import { publishedPresentationSchema } from "@/lib/publication";
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getOrganization } from "@/lib/session";
export async function GET() {
  const org = await getOrganization();
  if (!org)
    return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  const now = new Date();
  const [totalEvents, publishedEvents, activeEvents, registrations, upcoming, past, recent] =
    await Promise.all([
      db.event.count({ where: { organizationId: org.id } }),
      db.event.count({ where: { organizationId: org.id, isPublished: true, isCancelled: false } }),
      db.event.count({
        where: {
          organizationId: org.id,
          isPublished: true,
          isClosed: false,
          isCancelled: false,
          startsAt: { lte: now },
          endsAt: { gt: now },
        },
      }),
      db.registration.count({ where: { event: { organizationId: org.id } } }),
      db.event.findMany({
        where: { organizationId: org.id, endsAt: { gt: now }, isCancelled: false },
        include: { _count: { select: { registrations: true } } },
        orderBy: { startsAt: "asc" },
        take: 6,
      }),
      db.event.findMany({
        where: { organizationId: org.id, endsAt: { lte: now } },
        include: { _count: { select: { registrations: true } } },
        orderBy: { endsAt: "desc" },
        take: 4,
      }),
      db.registration.findMany({
        where: { event: { organizationId: org.id } },
        include: {
          event: { select: { name: true, slug: true } },
          ticket: { select: { name: true } },
        },
        orderBy: { createdAt: "desc" },
        take: 6,
      }),
    ]);
  return NextResponse.json({
    metrics: { totalEvents, publishedEvents, activeEvents, registrations },
    upcoming: upcoming.slice(0, 4).map((e) => {
        const snapshot = publishedPresentationSchema.safeParse(
          e.publishedEventConfig,
        );
        return {
          id: e.id, name: e.name, slug: e.slug, startsAt: e.startsAt,
          endsAt: e.endsAt, isPublished: e.isPublished, isClosed: e.isClosed,
          isCancelled: e.isCancelled, _count: { registrations: e._count.registrations },
          publicBanner:
            e.isPublished && !e.isCancelled ? snapshot.data?.bannerUrl : null,
        };
      }),
    past: past.map((e) => ({ id: e.id, name: e.name, slug: e.slug, startsAt: e.startsAt, endsAt: e.endsAt, isPublished: e.isPublished, isClosed: e.isClosed, isCancelled: e.isCancelled, _count: { registrations: e._count.registrations } })),
    recent,
  });
}
