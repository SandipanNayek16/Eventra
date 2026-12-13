import { z } from "zod";
import { signals } from "@/lib/metrics";

const metric = z
  .object({
    name: z.enum(signals),
    value: z.number().finite().min(0).max(120000),
  })
  .strict();
let minute = 0,
  received = 0;

export async function POST(request: Request) {
  const size = Number(request.headers.get("content-length"));
  if (
    request.headers.get("sec-fetch-site") !== "same-origin" ||
    request.headers.get("content-type") !== "application/json" ||
    !(size > 0 && size <= 96)
  )
    return new Response(null, { status: 400 });
  // Bound log volume per function instance without writing to the event database.
  const now = Math.floor(Date.now() / 60000);
  if (minute !== now) {
    minute = now;
    received = 0;
  }
  if (++received > 600) return new Response(null, { status: 204 });
  const parsed = metric.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return new Response(null, { status: 400 });
  console.info("eventra.metric", parsed.data.name, parsed.data.value);
  return new Response(null, { status: 204 });
}
