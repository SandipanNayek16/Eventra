import { NextResponse } from "next/server";
import {
  releaseRegistrationTestBarrier,
  waitForRegistrationTestBarrier,
} from "@/lib/registration-test-barrier";

export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ token: string }> },
) {
  const { token } = await params;
  const ready = await waitForRegistrationTestBarrier(token);
  return ready
    ? NextResponse.json({ ready: true }, { headers: { "Cache-Control": "no-store" } })
    : new Response(null, { status: 404, headers: { "Cache-Control": "no-store" } });
}

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ token: string }> },
) {
  const { token } = await params;
  return releaseRegistrationTestBarrier(token)
    ? NextResponse.json({ released: true }, { headers: { "Cache-Control": "no-store" } })
    : new Response(null, { status: 404, headers: { "Cache-Control": "no-store" } });
}
