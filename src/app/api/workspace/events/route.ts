import { NextResponse } from "next/server";
import { z } from "zod";
import { getOrganization } from "@/lib/session";
import { workspaceEvents } from "@/lib/workspace-events";

const querySchema = z.object({
  q: z.string().trim().max(120).default(""),
  page: z.coerce.number().int().min(1).max(10000).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(24),
  from: z.coerce.date().optional(), to: z.coerce.date().optional(),
  status: z.enum(["all", "draft", "published", "upcoming", "completed", "cancelled", "closed", "live"]).default("all"),
  category: z.string().trim().max(80).default(""),
  sort: z.enum(["newest", "date", "name"]).default("newest"),
});
export async function GET(request: Request) {
  const org = await getOrganization();
  if (!org) return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  const parsed = querySchema.safeParse(Object.fromEntries(new URL(request.url).searchParams));
  if (!parsed.success) return NextResponse.json({ error: "Invalid event search." }, { status: 400 });
  const { q, page, limit, from, to, status, category, sort } = parsed.data;
  if (from && to && from > to) return NextResponse.json({ error: "Invalid date range." }, { status: 400 });
  const { events, total } = await workspaceEvents(org.id, { q, from, to, status, category, sort, limit, offset: (page - 1) * limit });
  return NextResponse.json({
    events: events.map(({ id, name, slug, category, venue, mode, timeZone, startsAt, endsAt, bannerUrl, capacity, registrationsCount, isPublished, isClosed, isCancelled }) =>
      ({ id, name, slug, category, venue, mode, timeZone, startsAt, endsAt, bannerUrl, capacity, registrationsCount, isPublished, isClosed, isCancelled })),
    total, page, pages: Math.ceil(total / limit),
  }, { headers: { "Cache-Control": "private, no-store" } });
}
