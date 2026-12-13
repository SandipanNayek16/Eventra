import { NextResponse } from "next/server";
import { getPublicEvent } from "@/lib/public-event";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  const result = await getPublicEvent((await params).slug);
  const body =
    result.status === 200
      ? { event: result.event }
      : {
          error:
            result.status === 404
              ? "Event not found."
              : "The published event configuration is unavailable.",
        };
  return NextResponse.json(body, {
    status: result.status,
    headers: { "Cache-Control": "private, no-store" },
  });
}
