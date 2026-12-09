import { readFile } from "node:fs/promises";
import { resolve, sep } from "node:path";
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getOrganization } from "@/lib/session";
import { publishedMediaReferences } from "@/lib/publication";

export const runtime = "nodejs";
const root = resolve(process.cwd(), "var", "uploads");
const types: Record<string, string> = {
  jpg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
};

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ organizationId: string; filename: string }> },
) {
  const { organizationId, filename } = await params;
  if (!/^[a-z0-9]{20,32}$/.test(organizationId))
    return new Response(null, { status: 404 });
  const match = /^([0-9a-f-]{36})\.(jpg|png|webp)$/.exec(filename);
  if (!match) return new Response(null, { status: 404 });
  const assetUrl = `/api/uploads/${organizationId}/${filename}`;
  const viewer = await getOrganization();
  const isOwner = viewer?.id === organizationId;
  if (!isOwner) {
    const publishedEvents = await db.event.findMany({
      where: {
        organizationId,
        isPublished: true,
        isCancelled: false,
      },
      select: { publishedMediaRefs: true, publishedEventConfig: true },
    });
    const publicUse = publishedEvents.some((event) => {
      const storedRefs = Array.isArray(event.publishedMediaRefs)
        ? event.publishedMediaRefs.filter(
            (value): value is string => typeof value === "string",
          )
        : publishedMediaReferences(event.publishedEventConfig);
      return storedRefs.includes(assetUrl);
    });
    if (!publicUse) return new Response(null, { status: 404 });
  }
  const path = resolve(root, organizationId, filename);
  if (!path.startsWith(`${root}${sep}`))
    return new Response(null, { status: 404 });
  try {
    const bytes = await readFile(path);
    return new NextResponse(new Uint8Array(bytes), {
      headers: {
        "Content-Type": types[match[2]],
        "Content-Length": String(bytes.byteLength),
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return new Response(null, { status: 404 });
  }
}
