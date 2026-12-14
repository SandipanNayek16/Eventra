import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { getOrganization } from "@/lib/session";
const querySchema = z.object({
  q: z.string().max(120).default(""),
  page: z.coerce.number().int().min(1).max(10000).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(24),
  from: z.coerce.date().optional(),
  to: z.coerce.date().optional(),
  status: z
    .enum([
      "all",
      "draft",
      "published",
      "upcoming",
      "completed",
      "cancelled",
      "closed",
    ])
    .default("all"),
  category: z.string().max(80).default(""),
  sort: z.enum(["newest", "date", "name"]).default("newest"),
});
export async function GET(request: Request) {
  const org = await getOrganization();
  if (!org)
    return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  const parsed = querySchema.safeParse(
    Object.fromEntries(new URL(request.url).searchParams),
  );
  if (!parsed.success)
    return NextResponse.json(
      { error: "Invalid event search." },
      { status: 400 },
    );
  const { q, page, limit, from, to, status, category, sort } = parsed.data;
  if (from && to && from > to)
    return NextResponse.json({ error: "Invalid date range." }, { status: 400 });
  const where = {
    organizationId: org.id,
    name: { contains: q },
    ...(category ? { category: { contains: category } } : {}),
    ...(status === "draft" ? { isPublished: false, isCancelled: false } : {}),
    ...(status === "published"
      ? { isPublished: true, isCancelled: false }
      : {}),
    ...(status === "cancelled" ? { isCancelled: true } : {}),
    ...(status === "closed" ? { isClosed: true, isCancelled: false } : {}),
    ...(status === "upcoming"
      ? { isCancelled: false, startsAt: { gt: new Date() } }
      : {}),
    ...(status === "completed" ? { endsAt: { lt: new Date() } } : {}),
    AND: [
      ...(from ? [{ endsAt: { gte: from } }] : []),
      ...(to ? [{ startsAt: { lte: to } }] : []),
    ],
  };
  const [total, events] = await Promise.all([
    db.event.count({ where }),
    db.event.findMany({
      where,
      take: limit,
      skip: (page - 1) * limit,
      orderBy:
        sort === "name"
          ? { name: "asc" }
          : sort === "date"
            ? { startsAt: "asc" }
            : { createdAt: "desc" },
      select: {
        id: true,
        name: true,
        slug: true,
        category: true,
        venue: true,
        mode: true,
        timeZone: true,
        startsAt: true,
        endsAt: true,
        bannerUrl: true,
        capacity: true,
        registrationsCount: true,
        isPublished: true,
        isClosed: true,
        isCancelled: true,
      },
    }),
  ]);
  return NextResponse.json({
    events,
    total,
    page,
    pages: Math.ceil(total / limit),
  });
}
