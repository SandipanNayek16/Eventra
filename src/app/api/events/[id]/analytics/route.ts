import { NextResponse } from "next/server";
import { Temporal } from "@js-temporal/polyfill";
import { z } from "zod";
import { db } from "@/lib/db";
import { getOrganization } from "@/lib/session";
import { aggregateRegistrationAnalytics } from "@/lib/analytics";

const paramsSchema = z.object({ id: z.string().min(1).max(80) });
const querySchema = z.object({
  range: z.enum(["7d", "30d", "all", "custom"]).default("30d"),
  from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
});

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const organization = await getOrganization();
  if (!organization)
    return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  const parsedParams = paramsSchema.safeParse(await params);
  const url = new URL(request.url);
  const parsedQuery = querySchema.safeParse({
    range: url.searchParams.get("range") ?? "30d",
    from: url.searchParams.get("from") ?? undefined,
    to: url.searchParams.get("to") ?? undefined,
  });
  if (!parsedParams.success || !parsedQuery.success)
    return NextResponse.json({ error: "Choose a valid analytics date range." }, { status: 400 });
  const event = await db.event.findFirst({
    where: { id: parsedParams.data.id, organizationId: organization.id },
    select: {
      id: true, name: true, startsAt: true, createdAt: true, timeZone: true,
      capacity: true, registrationsCount: true,
      tickets: { select: { id: true, name: true, capacity: true, sold: true }, orderBy: { createdAt: "asc" } },
    },
  });
  if (!event) return NextResponse.json({ error: "Event not found." }, { status: 404 });

  let timeZone = event.timeZone;
  try { new Intl.DateTimeFormat("en", { timeZone }).format(); }
  catch { timeZone = "UTC"; }
  const today = Temporal.Now.plainDateISO(timeZone);
  let startDate: Temporal.PlainDate;
  let endDate: Temporal.PlainDate;
  const { range, from, to } = parsedQuery.data;
  try {
    if (range === "custom") {
      if (!from || !to) throw new Error("Choose both dates for a custom range.");
      startDate = Temporal.PlainDate.from(from);
      endDate = Temporal.PlainDate.from(to);
    } else if (range === "all") {
      startDate = Temporal.Instant.from(event.createdAt.toISOString()).toZonedDateTimeISO(timeZone).toPlainDate();
      endDate = today;
    } else {
      const days = range === "7d" ? 7 : 30;
      startDate = today.subtract({ days: days - 1 });
      endDate = today;
    }
  } catch {
    return NextResponse.json({ error: "The selected dates are invalid." }, { status: 400 });
  }
  const spanDays = (Date.parse(endDate.toString()) - Date.parse(startDate.toString())) / 86_400_000;
  if (Temporal.PlainDate.compare(startDate, endDate) > 0 || Temporal.PlainDate.compare(endDate, today) > 0 || spanDays > 3660)
    return NextResponse.json({ error: "Choose a date range in the past, no longer than ten years." }, { status: 400 });
  const start = startDate.toZonedDateTime({ timeZone, plainTime: "00:00" }).toInstant().toString();
  const endExclusive = endDate.add({ days: 1 }).toZonedDateTime({ timeZone, plainTime: "00:00" }).toInstant().toString();
  const rows = await db.registration.findMany({
    where: { eventId: event.id, createdAt: { gte: new Date(start), lt: new Date(endExclusive) } },
    orderBy: { createdAt: "desc" },
    take: 100001,
    select: { createdAt: true, ticketId: true },
  });
  const granularity = range === "all" || spanDays > 120 ? "week" : "day";
  const aggregates = aggregateRegistrationAnalytics({
    registrations: rows.slice(0, 100000).reverse(),
    tickets: event.tickets,
    timeZone,
    startDate: startDate.toString(),
    endDate: endDate.toString(),
    granularity,
  });
  const recent = await db.registration.findMany({
    where: { eventId: event.id },
    orderBy: { createdAt: "desc" },
    take: 6,
    select: { fullName: true, createdAt: true, ticket: { select: { name: true } } },
  });
  const registrationsAllTime = await db.registration.count({ where: { eventId: event.id } });
  return NextResponse.json({
    event: { id: event.id, name: event.name, timeZone },
    range: { preset: range, from: startDate.toString(), to: endDate.toString() },
    ...aggregates,
    capacity: event.capacity,
    registrationsAllTime,
    remainingSeats: Math.max(0, event.capacity - registrationsAllTime),
    utilization: event.capacity ? Math.min(100, Math.round(registrationsAllTime / event.capacity * 100)) : 0,
    truncated: rows.length > 100000,
    recent,
  }, { headers: { "Cache-Control": "private, no-store" } });
}
