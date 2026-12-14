import { publishedPresentationSchema } from "@/lib/publication";
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getOrganization } from "@/lib/session";
import { registrationAvailability } from "@/lib/registration-availability";
export async function GET() {
  const org = await getOrganization();
  if (!org)
    return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  const now = new Date();
  const [
    totalEvents,
    publishedEvents,
    activeEvents,
    registrations,
    upcoming,
    past,
    recent,
    capacity,
    profile,
  ] = await Promise.all([
    db.event.count({ where: { organizationId: org.id } }),
    db.event.count({
      where: { organizationId: org.id, isPublished: true, isCancelled: false },
    }),
    db.event.count({
      where: {
        organizationId: org.id,
        isPublished: true,
        isCancelled: false,
        startsAt: { lte: now },
        endsAt: { gt: now },
      },
    }),
    db.registration.count({ where: { event: { organizationId: org.id } } }),
    db.event.findMany({
      where: {
        organizationId: org.id,
        endsAt: { gt: now },
        isCancelled: false,
      },
      include: {
        _count: { select: { registrations: true } },
        tickets: { select: { capacity: true, sold: true } },
      },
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
      select: {
        id: true,
        fullName: true,
        createdAt: true,
        event: { select: { name: true, slug: true } },
        ticket: { select: { name: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 6,
    }),
    db.event.aggregate({
      where: { organizationId: org.id, isCancelled: false },
      _sum: { capacity: true, registrationsCount: true },
    }),
    db.organization.findUnique({
      where: { id: org.id },
      select: { description: true, logoUrl: true, phone: true },
    }),
  ]);
  return NextResponse.json({
    metrics: {
      totalEvents,
      publishedEvents,
      activeEvents,
      registrations,
      capacity: capacity._sum.capacity ?? 0,
      capacityUsed: capacity._sum.registrationsCount ?? 0,
    },
    organization: {
      name: org.name,
      profileComplete: Boolean(
        profile?.description && profile?.logoUrl && profile?.phone,
      ),
    },
    upcoming: upcoming.slice(0, 4).map((e) => {
      const snapshot = publishedPresentationSchema.safeParse(
        e.publishedEventConfig,
      );
      const availability = registrationAvailability({
        now,
        published: e.isPublished,
        cancelled: e.isCancelled,
        manuallyClosed: e.isClosed,
        startsAt: snapshot.data?.startsAt ?? e.startsAt,
        registrationOpens: e.registrationOpens,
        registrationCloses: e.registrationCloses,
        eventRemaining: e.capacity - e.registrationsCount,
        ticketRemaining: e.tickets.map(
          (ticket) => ticket.capacity - ticket.sold,
        ),
      });
      const labels = {
        unpublished: "Draft",
        cancelled: "Cancelled",
        closed: "Closed",
        "not-open": "Opens soon",
        "registration-ended": "Registration ended",
        "event-started": "Event started",
        "sold-out": "Full",
      };
      return {
        id: e.id,
        name: e.name,
        slug: e.slug,
        startsAt: e.startsAt,
        endsAt: e.endsAt,
        isPublished: e.isPublished,
        isClosed: e.isClosed,
        timeZone: e.timeZone,
        registrationAvailability: availability.reason
          ? labels[availability.reason]
          : "Registration open",
        isCancelled: e.isCancelled,
        _count: { registrations: e._count.registrations },
        publicBanner:
          e.isPublished && !e.isCancelled ? snapshot.data?.bannerUrl : null,
      };
    }),
    past: past.map((e) => ({
      id: e.id,
      name: e.name,
      slug: e.slug,
      startsAt: e.startsAt,
      endsAt: e.endsAt,
      isPublished: e.isPublished,
      isClosed: e.isClosed,
      isCancelled: e.isCancelled,
      _count: { registrations: e._count.registrations },
    })),
    recent,
  });
}
