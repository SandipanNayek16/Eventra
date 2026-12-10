import { v2 as cloudinary } from "cloudinary";
import { get } from "@vercel/blob";
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getOrganization } from "@/lib/session";
import { publishedMediaReferences } from "@/lib/publication";
import { readBoundedResponse } from "@/lib/bounded-response";
import { isOrganizationBlobPath } from "@/lib/blob-cleanup";

export const runtime = "nodejs";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ assetId: string }> },
) {
  const { assetId } = await params;
  if (!/^c[a-z0-9]{24}$/.test(assetId)) return new Response(null, { status: 404 });
  const asset = await db.mediaAsset.findUnique({ where: { id: assetId } });
  if (!asset) return new Response(null, { status: 404 });

  const viewer = await getOrganization();
  if (viewer?.id !== asset.organizationId) {
    const events = await db.event.findMany({
      where: {
        organizationId: asset.organizationId,
        isPublished: true,
        isCancelled: false,
      },
      select: { publishedMediaRefs: true, publishedEventConfig: true },
    });
    const routeUrl = `/api/media/${asset.id}`;
    const isPublished = events.some((event) => {
      const refs = Array.isArray(event.publishedMediaRefs)
        ? event.publishedMediaRefs.filter((value): value is string => typeof value === "string")
        : publishedMediaReferences(event.publishedEventConfig);
      return refs.includes(routeUrl);
    });
    if (!isPublished) return new Response(null, { status: 404 });
  }

  if (asset.provider === "vercel-blob") {
    if (!isOrganizationBlobPath(asset.publicId, asset.organizationId))
      return new Response(null, { status: 404 });
    try {
      const blob = await get(asset.publicId, { access: "private" });
      if (!blob || blob.statusCode !== 200 || blob.blob.contentType !== "image/webp" || blob.blob.size > 8 * 1024 * 1024)
        return new Response(null, { status: 404 });
      return new Response(blob.stream, {
        headers: {
          "Content-Type": "image/webp",
          "Content-Length": String(blob.blob.size),
          "Cache-Control": "private, no-store",
          "X-Content-Type-Options": "nosniff",
        },
      });
    } catch {
      return new Response(null, { status: 502 });
    }
  }
  if (asset.provider !== "cloudinary") return new Response(null, { status: 404 });

  const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
  const apiKey = process.env.CLOUDINARY_API_KEY;
  const apiSecret = process.env.CLOUDINARY_API_SECRET;
  if (!cloudName || !apiKey || !apiSecret)
    return new Response(null, { status: 503 });

  try {
    cloudinary.config({ cloud_name: cloudName, api_key: apiKey, api_secret: apiSecret, secure: true });
    const signedUrl = cloudinary.utils.private_download_url(
      asset.publicId,
      asset.format,
      {
        resource_type: "image",
        type: "authenticated",
        expires_at: Math.floor(Date.now() / 1000) + 60,
      },
    );
    const parsedUrl = new URL(signedUrl);
    if (
      parsedUrl.protocol !== "https:" ||
      parsedUrl.hostname !== "api.cloudinary.com" ||
      parsedUrl.pathname !== `/v1_1/${cloudName}/image/download`
    ) return new Response(null, { status: 502 });
    const response = await fetch(parsedUrl, {
      redirect: "error",
      signal: AbortSignal.timeout(15_000),
    });
    if (!response.ok) return new Response(null, { status: 502 });
    const type = response.headers.get("content-type")?.split(";")[0];
    if (type !== "image/webp") return new Response(null, { status: 502 });
    const bytes = await readBoundedResponse(response, 8 * 1024 * 1024);
    if (!bytes) return new Response(null, { status: 502 });
    return new NextResponse(Buffer.from(bytes), {
      headers: {
        "Content-Type": "image/webp",
        "Content-Length": String(bytes.byteLength),
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return new Response(null, { status: 502 });
  }
}
