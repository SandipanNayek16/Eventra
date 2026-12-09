import { Temporal } from "@js-temporal/polyfill";

export type RegistrationPoint = { createdAt: Date; ticketId: string };
export type AnalyticsTicket = { id: string; name: string; capacity: number; sold: number };

function dateKey(value: Temporal.PlainDate) {
  return value.toString();
}

export function aggregateRegistrationAnalytics(input: {
  registrations: RegistrationPoint[];
  tickets: AnalyticsTicket[];
  timeZone: string;
  startDate: string;
  endDate: string;
  granularity: "day" | "week";
}) {
  const counts = new Map<string, number>();
  const ticketCounts = new Map(input.tickets.map((ticket) => [ticket.id, 0]));
  for (const registration of input.registrations) {
    const local = Temporal.Instant.from(registration.createdAt.toISOString()).toZonedDateTimeISO(input.timeZone).toPlainDate();
    const bucket = input.granularity === "week"
      ? local.subtract({ days: local.dayOfWeek - 1 })
      : local;
    const key = dateKey(bucket);
    counts.set(key, (counts.get(key) ?? 0) + 1);
    if (ticketCounts.has(registration.ticketId))
      ticketCounts.set(registration.ticketId, ticketCounts.get(registration.ticketId)! + 1);
  }
  let cursor = Temporal.PlainDate.from(input.startDate);
  const end = Temporal.PlainDate.from(input.endDate);
  const points: Array<{ date: string; count: number }> = [];
  if (input.granularity === "week") cursor = cursor.subtract({ days: cursor.dayOfWeek - 1 });
  while (Temporal.PlainDate.compare(cursor, end) <= 0) {
    const key = dateKey(cursor);
    points.push({ date: key, count: counts.get(key) ?? 0 });
    cursor = cursor.add({ days: input.granularity === "week" ? 7 : 1 });
    if (points.length >= 740) break;
  }
  const total = input.registrations.length;
  return {
    total,
    trend: points,
    granularity: input.granularity,
    ticketDistribution: input.tickets.map((ticket) => ({
      id: ticket.id,
      name: ticket.name,
      count: ticketCounts.get(ticket.id) ?? 0,
      sold: ticket.sold,
      capacity: ticket.capacity,
    })),
  };
}
