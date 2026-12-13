import { publishedPresentationSchema } from "@/lib/publication";
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getOrganization } from "@/lib/session";
export async function GET() {
  const org = await getOrganization();
  if (!org)
    return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  const now = new Date();
  const [totalEvents, activeEvents, registrations, events, recent] =
    await Promise.all([
      db.event.count({ where: { organizationId: org.id } }),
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
        where: { organizationId: org.id },
        include: { _count: { select: { registrations: true } } },
        orderBy: { startsAt: "asc" },
        take: 100,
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
    metrics: { totalEvents, activeEvents, registrations },
    upcoming: events
      .filter((e) => e.startsAt >= now)
      .slice(0, 4)
      .map((e) => {
        const snapshot = publishedPresentationSchema.safeParse(
          e.publishedEventConfig,
        );
        return {
          ...e,
          publicBanner:
            e.isPublished && !e.isCancelled ? snapshot.data?.bannerUrl : null,
        };
      }),
    past: events.filter((e) => e.startsAt < now).slice(0, 4),
    recent,
  });
}
