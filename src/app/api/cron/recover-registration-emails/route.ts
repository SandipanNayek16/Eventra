import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { recoverRegistrationEmails } from "@/lib/email-lifecycle";

export const dynamic = "force-dynamic";

function isAuthorized(request: Request) {
  const expected = process.env.CRON_SECRET;
  const supplied = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (!expected || !supplied) return false;
  const left = Buffer.from(expected);
  const right = Buffer.from(supplied);
  return left.length === right.length && timingSafeEqual(left, right);
}

export async function POST(request: Request) {
  if (!process.env.CRON_SECRET)
    return NextResponse.json(
      { error: "Email recovery is not configured." },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  if (!isAuthorized(request))
    return NextResponse.json(
      { error: "Unauthorized." },
      { status: 401, headers: { "Cache-Control": "no-store" } },
    );
  const limit = Number(new URL(request.url).searchParams.get("limit") ?? "50");
  const result = await recoverRegistrationEmails(
    Number.isFinite(limit) ? Math.max(1, Math.min(100, Math.trunc(limit))) : 50,
  );
  return NextResponse.json(result, {
    headers: { "Cache-Control": "no-store" },
  });
}
