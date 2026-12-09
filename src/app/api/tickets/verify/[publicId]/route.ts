import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { consumeTrustedAddressLimit } from "@/lib/rate-limit";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ publicId: string }> },
) {
  const { publicId } = await params;
  if (!/^EV-[A-F0-9-]{36}$/.test(publicId))
    return NextResponse.json({ valid: false }, { status: 404, headers: { "Cache-Control": "no-store" } });
  const rate = await consumeTrustedAddressLimit("ticket-verification", request, 120, 60 * 60 * 1000);
  if ("unavailable" in rate && rate.unavailable)
    return NextResponse.json({ error: "Trusted proxy rate limiting is not configured." }, { status: 503, headers: { "Cache-Control": "no-store" } });
  if (!rate.allowed)
    return NextResponse.json({ error: "Verification is temporarily rate limited." }, { status: 429, headers: { "Cache-Control": "no-store", "Retry-After": String(rate.retryAfterSeconds) } });
  const registration = await db.registration.findUnique({
    where: { publicId },
    select: { id: true, event: { select: { isCancelled: true } } },
  });
  if (!registration || registration.event.isCancelled)
    return NextResponse.json({ valid: false }, { status: 404, headers: { "Cache-Control": "no-store" } });
  return NextResponse.json({ valid: true }, { headers: { "Cache-Control": "no-store" } });
}
