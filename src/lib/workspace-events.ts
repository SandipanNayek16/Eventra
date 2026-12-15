import "server-only";
import { Prisma } from "@prisma/client";
import { db, usesPostgres } from "@/lib/db";
import { epochMillis, publishedDate, publishedText } from "@/lib/workspace-sql";
import { publishedPresentationSchema } from "@/lib/publication";

type Status = "all" | "draft" | "published" | "upcoming" | "completed" | "cancelled" | "closed" | "live" | "active";
type Filters = {
  status?: Status;
  q?: string;
  category?: string;
  from?: Date;
  to?: Date;
  now?: Date;
  sort?: "newest" | "date" | "name" | "completed";
  limit: number;
  offset?: number;
};

function contains(column: Prisma.Sql, value: string) {
  return usesPostgres
    ? Prisma.sql`strpos(lower(${column}), lower(${value})) > 0`
    : Prisma.sql`instr(lower(${column}), lower(${value})) > 0`;
}

/** Published events follow the last published schedule until republished. */
export async function workspaceEvents(organizationId: string, filters: Filters) {
  const { status = "all", q = "", category = "", from, to, sort = "newest", limit, offset = 0 } = filters;
  const now = (filters.now ?? new Date()).getTime();
  const start = publishedDate("startsAt");
  const end = publishedDate("endsAt");
  const conditions: Prisma.Sql[] = [Prisma.sql`e."organizationId" = ${organizationId}`];
  if (q) conditions.push(contains(publishedText("name"), q));
  if (category) conditions.push(contains(publishedText("category"), category));
  if (from) conditions.push(Prisma.sql`${end} >= ${from.getTime()}`);
  if (to) conditions.push(Prisma.sql`${start} <= ${to.getTime()}`);
  if (status === "draft") conditions.push(Prisma.sql`NOT e."isPublished" AND NOT e."isCancelled"`);
  if (status === "published") conditions.push(Prisma.sql`e."isPublished" AND NOT e."isCancelled"`);
  if (status === "cancelled") conditions.push(Prisma.sql`e."isCancelled"`);
  if (status === "closed") conditions.push(Prisma.sql`e."isClosed" AND NOT e."isCancelled"`);
  if (status === "upcoming") conditions.push(Prisma.sql`NOT e."isCancelled" AND ${start} > ${now}`);
  if (status === "active") conditions.push(Prisma.sql`NOT e."isCancelled" AND ${end} > ${now}`);
  if (status === "completed") conditions.push(Prisma.sql`(e."isPublished" OR e."isCancelled") AND ${end} <= ${now}`);
  if (status === "live") conditions.push(Prisma.sql`e."isPublished" AND NOT e."isCancelled" AND ${start} <= ${now} AND ${end} > ${now}`);
  const where = Prisma.join(conditions, " AND ");
  const order = sort === "date" ? start : sort === "completed" ? end : sort === "name" ? publishedText("name") : epochMillis(Prisma.raw('e."createdAt"'));
  const direction = sort === "date" || sort === "name" ? Prisma.raw("ASC") : Prisma.raw("DESC");
  const [ids, totals] = await Promise.all([
    db.$queryRaw<Array<{ id: string }>>(Prisma.sql`SELECT e."id" FROM "Event" e WHERE ${where} ORDER BY ${order} ${direction}, e."id" ASC LIMIT ${limit} OFFSET ${offset}`),
    db.$queryRaw<Array<{ count: bigint | number }>>(Prisma.sql`SELECT count(*) AS "count" FROM "Event" e WHERE ${where}`),
  ]);
  const rows = await db.event.findMany({
    where: { organizationId, id: { in: ids.map(({ id }) => id) } },
    include: {
      _count: { select: { registrations: true } },
      tickets: { select: { capacity: true, sold: true } },
    },
  });
  const byId = new Map(rows.map((row) => [row.id, row]));
  const events = ids.flatMap(({ id }) => {
    const row = byId.get(id);
    if (!row) return [];
    const snapshot = row.isPublished || row.isCancelled ? publishedPresentationSchema.safeParse(row.publishedEventConfig) : null;
    const published = snapshot?.success ? snapshot.data : null;
    return [{
      ...row,
      name: published?.name ?? row.name,
      category: published?.category ?? row.category,
      venue: published?.venue ?? row.venue,
      mode: published?.mode ?? row.mode,
      startsAt: published ? new Date(published.startsAt) : row.startsAt,
      endsAt: published ? new Date(published.endsAt) : row.endsAt,
      timeZone: published?.timeZone ?? row.timeZone,
      registrationOpens: published ? (published.registrationOpens ? new Date(published.registrationOpens) : null) : row.registrationOpens,
      registrationCloses: published ? (published.registrationCloses ? new Date(published.registrationCloses) : null) : row.registrationCloses,
      bannerUrl: published?.bannerUrl ?? (row.isPublished ? null : row.bannerUrl),
    }];
  });
  return { events, total: Number(totals[0]?.count ?? 0) };
}
