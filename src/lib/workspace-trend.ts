import "server-only";
import { Prisma } from "@prisma/client";
import { cache } from "react";
import { db } from "@/lib/db";
import { epochMillis, registrationBucket } from "@/lib/workspace-sql";

type Interval = "day" | "week" | "month";
function bucket(date: Date, interval: Interval) {
  const result = new Date(date);
  result.setUTCHours(0, 0, 0, 0);
  if (interval === "month") result.setUTCDate(1);
  if (interval === "week") result.setUTCDate(result.getUTCDate() - ((result.getUTCDay() + 6) % 7));
  return result.toISOString().slice(0, 10);
}
export async function workspaceTrend(organizationId: string, from: Date, to: Date, interval: Interval) {
  const timestamp = epochMillis(Prisma.raw('r."createdAt"'));
  const rows = await db.$queryRaw<Array<{ date: string; count: bigint | number }>>(Prisma.sql`
    SELECT ${registrationBucket(interval)} AS "date", count(*) AS "count"
    FROM "Registration" r JOIN "Event" e ON e."id" = r."eventId"
    WHERE e."organizationId" = ${organizationId}
      AND ${timestamp} >= ${from.getTime()} AND ${timestamp} <= ${to.getTime()}
    GROUP BY 1 ORDER BY 1
  `);
  const counts = new Map(rows.map((row) => [row.date, Number(row.count)] as const));
  const total = rows.reduce((sum, row) => sum + Number(row.count), 0);
  const trend: Array<{ date: string; count: number }> = [];
  const cursor = new Date(bucket(from, interval) + "T00:00:00Z");
  while (cursor <= to && trend.length < 1200) {
    const date = cursor.toISOString().slice(0, 10);
    trend.push({ date, count: counts.get(date) ?? 0 });
    if (interval === "month") cursor.setUTCMonth(cursor.getUTCMonth() + 1);
    else cursor.setUTCDate(cursor.getUTCDate() + (interval === "week" ? 7 : 1));
  }
  return { trend, total, interval, truncated: cursor <= to, timeZone: "UTC" };
}
export function defaultTrendRange() {
  const to = new Date();
  const from = new Date(to);
  from.setUTCHours(0, 0, 0, 0);
  from.setUTCDate(from.getUTCDate() - 29);
  return { from, to };
}

// Share the initial chart query within a single server render.
export const defaultWorkspaceTrend = cache(async (organizationId: string) => {
  const { from, to } = defaultTrendRange();
  return workspaceTrend(organizationId, from, to, "day");
});

export async function workspaceCreationTrend(organizationId: string, from: Date, to: Date) {
  const column = Prisma.raw('e."createdAt"');
  const timestamp = epochMillis(column);
  const rows = await db.$queryRaw<Array<{ date: string; count: bigint | number }>>(Prisma.sql`
    SELECT ${registrationBucket("day", column)} AS "date", count(*) AS "count"
    FROM "Event" e WHERE e."organizationId" = ${organizationId}
      AND ${timestamp} >= ${from.getTime()} AND ${timestamp} <= ${to.getTime()}
    GROUP BY 1 ORDER BY 1
  `);
  return rows.map((row) => ({ date: row.date, count: Number(row.count) }));
}
