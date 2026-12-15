import "server-only";
import { Prisma } from "@prisma/client";
import { usesPostgres } from "@/lib/db";

// Dates are stored as UTC. SQLite installations may contain either millisecond
// integers or ISO strings, depending on the driver that wrote them.
export function epochMillis(column: Prisma.Sql) {
  return usesPostgres
    ? Prisma.sql`(extract(epoch from ${column}) * 1000)`
    : Prisma.sql`(CASE WHEN typeof(${column}) IN ('integer', 'real') THEN ${column} ELSE (julianday(${column}) - 2440587.5) * 86400000 END)`;
}

export function registrationBucket(interval: "day" | "week" | "month", column = Prisma.raw('r."createdAt"')) {
  if (usesPostgres) {
    const unit = { day: "day", week: "week", month: "month" }[interval];
    return Prisma.sql`to_char(date_trunc(${unit}, ${column}), 'YYYY-MM-DD')`;
  }
  const day = Prisma.sql`(CASE WHEN typeof(${column}) IN ('integer', 'real') THEN strftime('%Y-%m-%d', ${column} / 1000.0, 'unixepoch') ELSE strftime('%Y-%m-%d', ${column}) END)`;
  if (interval === "month") return Prisma.sql`strftime('%Y-%m-01', ${day})`;
  if (interval === "week")
    return Prisma.sql`date(${day}, '-' || ((strftime('%w', ${day}) + 6) % 7) || ' days')`;
  return day;
}

export function publishedDate(field: "startsAt" | "endsAt") {
  const draft = epochMillis(Prisma.raw(`e."${field}"`));
  const snapshot = usesPostgres
    ? Prisma.sql`(extract(epoch from (e."publishedEventConfig" ->> ${field})::timestamptz) * 1000)`
    : Prisma.sql`((julianday(json_extract(e."publishedEventConfig", ${"$." + field})) - 2440587.5) * 86400000)`;
  return Prisma.sql`(CASE WHEN e."isPublished" OR e."isCancelled" THEN COALESCE(${snapshot}, ${draft}) ELSE ${draft} END)`;
}

export function publishedText(field: "name" | "category") {
  const snapshot = usesPostgres
    ? Prisma.sql`(e."publishedEventConfig" ->> ${field})`
    : Prisma.sql`json_extract(e."publishedEventConfig", ${"$." + field})`;
  return Prisma.sql`(CASE WHEN e."isPublished" OR e."isCancelled" THEN COALESCE(${snapshot}, e."${Prisma.raw(field)}") ELSE e."${Prisma.raw(field)}" END)`;
}
