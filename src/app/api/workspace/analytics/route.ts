import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { getOrganization } from "@/lib/session";
const schema = z.object({
  days: z.enum(["7", "30", "90", "all", "custom"]).default("30"),
  interval: z.enum(["day", "week", "month"]).default("day"),
  from: z.iso.date().optional(),
  to: z.iso.date().optional(),
});
function bucket(date: Date, interval: string) {
  const result = new Date(date);
  result.setUTCHours(0, 0, 0, 0);
  if (interval === "month") result.setUTCDate(1);
  if (interval === "week")
    result.setUTCDate(result.getUTCDate() - ((result.getUTCDay() + 6) % 7));
  return result.toISOString().slice(0, 10);
}
export async function GET(request: Request) {
  const org = await getOrganization();
  if (!org)
    return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  const range = schema.safeParse(
    Object.fromEntries(new URL(request.url).searchParams),
  );
  if (!range.success)
    return NextResponse.json({ error: "Invalid range." }, { status: 400 });
  const { days, from: start, to: end } = range.data;
  const interval = days === "all" ? "month" : range.data.interval;
  const to =
    end && days === "custom" ? new Date(end + "T23:59:59.999Z") : new Date();
  let from = new Date(to);
  from.setUTCHours(0, 0, 0, 0);
  if (days === "custom") {
    if (!start || !end)
      return NextResponse.json(
        { error: "Choose both dates." },
        { status: 400 },
      );
    from = new Date(start + "T00:00:00Z");
  } else if (days === "all") {
    const first = await db.registration.findFirst({
      where: { event: { organizationId: org.id } },
      orderBy: { createdAt: "asc" },
      select: { createdAt: true },
    });
    if (first) from = first.createdAt;
  } else from.setUTCDate(from.getUTCDate() - Number(days) + 1);
  if (
    from > to ||
    (days === "custom" && to.getTime() - from.getTime() > 366 * 86400000)
  )
    return NextResponse.json(
      { error: "Choose an ordered range of up to one year." },
      { status: 400 },
    );
  const where = {
    event: { organizationId: org.id },
    createdAt: { gte: from, lte: to },
  };
  const [rows, total] = await Promise.all([
    db.registration.findMany({
      where,
      select: { createdAt: true },
      orderBy: { createdAt: "asc" },
      take: 100001,
    }),
    db.registration.count({ where }),
  ]);
  const counts = new Map<string, number>();
  for (const row of rows.slice(0, 100000)) {
    const key = bucket(row.createdAt, interval);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  const trend: Array<{ date: string; count: number }> = [];
  const cursor = new Date(bucket(from, interval) + "T00:00:00Z");
  while (cursor <= to && trend.length < 1200) {
    const date = cursor.toISOString().slice(0, 10);
    trend.push({ date, count: counts.get(date) ?? 0 });
    if (interval === "month") cursor.setUTCMonth(cursor.getUTCMonth() + 1);
    else cursor.setUTCDate(cursor.getUTCDate() + (interval === "week" ? 7 : 1));
  }
  return NextResponse.json({
    trend,
    total,
    interval,
    truncated: rows.length > 100000 || cursor <= to,
    timeZone: "UTC",
  });
}
