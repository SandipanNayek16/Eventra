import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { del, put } from "@vercel/blob";
import { v2 as cloudinary } from "cloudinary";
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { normalizeUploadedImage } from "@/lib/image-upload";
import { cleanupOrganizationAsset } from "@/lib/cloudinary-cleanup";
import { cleanupOrganizationBlob } from "@/lib/blob-cleanup";
import { consumeTrustedAddressLimit, consumeRateLimit } from "@/lib/rate-limit";
import { getOrganization, hasValidOrigin } from "@/lib/session";

export const runtime = "nodejs";
const maxBytes = 5 * 1024 * 1024;
const maxRequestBytes = maxBytes + 64 * 1024;
const root = resolve(process.cwd(), "var", "uploads");

async function boundedForm(request: Request) {
  const reader = request.body?.getReader();
  if (!reader) return null;
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > maxRequestBytes) {
        await reader.cancel();
        throw new Error("too-large");
      }
      chunks.push(value);
    }
  } catch (error) {
    if (error instanceof Error && error.message === "too-large") throw error;
    return null;
  }
  const body = Buffer.concat(chunks.map((chunk) => Buffer.from(chunk)));
  const bounded = new Request(request.url, {
    method: "POST",
    headers: request.headers,
    body,
  });
  return bounded.formData().catch(() => null);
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

  const contentLength = request.headers.get("content-length");
  if (contentLength && (!/^\d+$/.test(contentLength) || Number(contentLength) > maxRequestBytes))
    return NextResponse.json(
      { error: "Choose an image smaller than 5 MB." },
      { status: 413 },
    );

  let form: FormData | null;
  try {
    form = await boundedForm(request);
  } catch {
    return NextResponse.json(
      { error: "Choose an image smaller than 5 MB." },
      { status: 413 },
    );
  }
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
  let normalized: Buffer;
  try {
    normalized = await normalizeUploadedImage(bytes);
  } catch {
    return NextResponse.json(
      { error: "Upload a valid JPEG, PNG or WebP image." },
      { status: 415 },
    );
  }

  const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
  const apiKey = process.env.CLOUDINARY_API_KEY;
  const apiSecret = process.env.CLOUDINARY_API_SECRET;
  if (cloudName && apiKey && apiSecret) {
    cloudinary.config({ cloud_name: cloudName, api_key: apiKey, api_secret: apiSecret, secure: true });
    const generatedPublicId = randomUUID();
    let uploaded: Awaited<ReturnType<typeof cloudinary.uploader.upload>>;
    try {
      uploaded = await cloudinary.uploader.upload(
        `data:image/webp;base64,${normalized.toString("base64")}`,
        {
          resource_type: "image",
          type: "authenticated",
          folder: `eventra/${organization.id}`,
          public_id: generatedPublicId,
          format: "webp",
          overwrite: false,
          timeout: 15_000,
        },
      );
    } catch {
      return NextResponse.json(
        { error: "Image storage could not be reached." },
        { status: 502 },
      );
    }
    try {
      const asset = await db.mediaAsset.create({
        data: {
          organizationId: organization.id,
          provider: "cloudinary",
          publicId: uploaded.public_id,
          format: "webp",
          version: uploaded.version,
          byteSize: uploaded.bytes,
          width: uploaded.width,
          height: uploaded.height,
        },
        select: { id: true },
      });
      return NextResponse.json({ url: `/api/media/${asset.id}` }, { status: 201 });
    } catch {
      await cleanupOrganizationAsset(
        uploaded.public_id,
        organization.id,
        (publicId) =>
          cloudinary.uploader.destroy(publicId, {
            resource_type: "image",
            type: "authenticated",
            invalidate: true,
          }),
      );
      return NextResponse.json(
        { error: "Image storage could not be reached." },
        { status: 502 },
      );
    }
  }
  if (process.env.BLOB_STORE_ID || process.env.BLOB_READ_WRITE_TOKEN) {
    const pathname = `eventra/${organization.id}/${randomUUID()}.webp`;
    let uploaded: Awaited<ReturnType<typeof put>>;
    try {
      uploaded = await put(pathname, normalized, {
        access: "private",
        addRandomSuffix: false,
        allowOverwrite: false,
        contentType: "image/webp",
        maximumSizeInBytes: 8 * 1024 * 1024,
      });
    } catch {
      return NextResponse.json(
        { error: "Image storage could not be reached." },
        { status: 502 },
      );
    }
    try {
      const metadata = await import("sharp").then(({ default: sharp }) => sharp(normalized).metadata());
      const asset = await db.mediaAsset.create({
        data: {
          organizationId: organization.id,
          provider: "vercel-blob",
          publicId: uploaded.pathname,
          format: "webp",
          version: 1,
          byteSize: normalized.byteLength,
          width: metadata.width ?? 0,
          height: metadata.height ?? 0,
        },
        select: { id: true },
      });
      return NextResponse.json({ url: `/api/media/${asset.id}` }, { status: 201 });
    } catch {
      await cleanupOrganizationBlob(uploaded.pathname, organization.id, (path) => del(path));
      return NextResponse.json(
        { error: "Image storage could not be reached." },
        { status: 502 },
      );
    }
  }
  if (process.env.NODE_ENV === "production")
    return NextResponse.json(
      { error: "Connect a private Vercel Blob store or configure Cloudinary before uploading images in production." },
      { status: 503 },
    );

  const filename = `${randomUUID()}.webp`;
  const directory = resolve(root, organization.id);
  try {
    await mkdir(directory, { recursive: true });
    await writeFile(resolve(directory, filename), normalized, { flag: "wx" });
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
