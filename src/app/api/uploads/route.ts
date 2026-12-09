import { createHash, randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { NextResponse } from "next/server";
import { consumeTrustedAddressLimit, consumeRateLimit } from "@/lib/rate-limit";
import { getOrganization, hasValidOrigin } from "@/lib/session";

export const runtime = "nodejs";
const maxBytes = 5 * 1024 * 1024;
const root = resolve(process.cwd(), "var", "uploads");

function detectImage(bytes: Uint8Array) {
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff)
    return { mime: "image/jpeg", extension: "jpg" };
  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47
  )
    return { mime: "image/png", extension: "png" };
  if (
    bytes.length >= 12 &&
    String.fromCharCode(...bytes.slice(0, 4)) === "RIFF" &&
    String.fromCharCode(...bytes.slice(8, 12)) === "WEBP"
  )
    return { mime: "image/webp", extension: "webp" };
  return null;
}

export async function POST(request: Request) {
  if (!hasValidOrigin(request))
    return NextResponse.json(
      { error: "Request origin is not allowed." },
      { status: 403 },
    );
  const organization = await getOrganization();
  if (!organization)
    return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  const [addressRate, organizationRate] = await Promise.all([
    consumeTrustedAddressLimit(`upload:${organization.id}`, request, 20, 60 * 60 * 1000),
    consumeRateLimit(`upload-organization:${organization.id}`, 60, 60 * 60 * 1000),
  ]);
  if ("unavailable" in addressRate && addressRate.unavailable)
    return NextResponse.json(
      { error: "Trusted proxy rate limiting is not configured." },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  const rate = !addressRate.allowed ? addressRate : organizationRate;
  if (!rate.allowed)
    return NextResponse.json(
      { error: "Upload limit reached. Try again later." },
      {
        status: 429,
        headers: { "Retry-After": String(rate.retryAfterSeconds) },
      },
    );

  const contentLength = Number(request.headers.get("content-length"));
  if (Number.isFinite(contentLength) && contentLength > maxBytes + 64 * 1024)
    return NextResponse.json(
      { error: "Choose an image smaller than 5 MB." },
      { status: 413 },
    );

  const form = await request.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File) || file.size < 12 || file.size > maxBytes)
    return NextResponse.json(
      { error: "Choose an image smaller than 5 MB." },
      { status: 400 },
    );
  let bytes: Uint8Array<ArrayBuffer>;
  try {
    bytes = new Uint8Array(await file.arrayBuffer());
  } catch {
    return NextResponse.json(
      { error: "The selected image could not be read." },
      { status: 400 },
    );
  }
  const image = detectImage(bytes);
  if (!image)
    return NextResponse.json(
      { error: "Upload a valid JPEG, PNG or WebP image." },
      { status: 415 },
    );

  const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
  const apiKey = process.env.CLOUDINARY_API_KEY;
  const apiSecret = process.env.CLOUDINARY_API_SECRET;
  if (cloudName && apiKey && apiSecret) {
    const timestamp = Math.floor(Date.now() / 1000);
    const folder = `eventra/${organization.id}`;
    const signature = createHash("sha1")
      .update(`folder=${folder}&timestamp=${timestamp}${apiSecret}`)
      .digest("hex");
    const body = new FormData();
    body.set(
      "file",
      new Blob([bytes], { type: image.mime }),
      `event.${image.extension}`,
    );
    body.set("api_key", apiKey);
    body.set("timestamp", String(timestamp));
    body.set("folder", folder);
    body.set("signature", signature);
    try {
      const response = await fetch(
        `https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/image/upload`,
        { method: "POST", body, signal: AbortSignal.timeout(15_000) },
      );
      const result = await response.json();
      if (!response.ok || typeof result.secure_url !== "string")
        return NextResponse.json(
          { error: "Image storage could not accept the upload." },
          { status: 502 },
        );
      return NextResponse.json({ url: result.secure_url }, { status: 201 });
    } catch {
      return NextResponse.json(
        { error: "Image storage could not be reached." },
        { status: 502 },
      );
    }
  }
  if (process.env.NODE_ENV === "production")
    return NextResponse.json(
      { error: "Configure Cloudinary before uploading images in production." },
      { status: 503 },
    );

  const filename = `${randomUUID()}.${image.extension}`;
  const directory = resolve(root, organization.id);
  try {
    await mkdir(directory, { recursive: true });
    await writeFile(resolve(directory, filename), bytes, { flag: "wx" });
  } catch {
    return NextResponse.json(
      {
        error:
          "The image could not be stored. Check local storage availability.",
      },
      { status: 503 },
    );
  }
  return NextResponse.json(
    { url: `/api/uploads/${organization.id}/${filename}` },
    { status: 201 },
  );
}
