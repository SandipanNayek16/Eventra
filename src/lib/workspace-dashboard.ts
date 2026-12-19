import "server-only";
import { cache } from "react";
import { db } from "@/lib/db";
import { workspaceEvents } from "@/lib/workspace-events";
import { registrationAvailability } from "@/lib/registration-availability";
import { workspaceCreationTrend, defaultWorkspaceTrend } from "@/lib/workspace-trend";

// React cache is scoped to one server render. API requests have their own scope.
export const getWorkspaceDashboard = cache(async (organizationId: string) => {
  const now = new Date();
  const start = new Date(now);
  start.setUTCHours(0, 0, 0, 0);
  start.setUTCDate(start.getUTCDate() - 13);
  const [totalEvents, publishedEvents, drafts, live, registrations, upcoming, past, recent, capacity, profile, created, registrationTrend, customized] = await Promise.all([
    db.event.count({ where: { organizationId } }),
    db.event.count({ where: { organizationId, isPublished: true, isCancelled: false } }),
    db.event.count({ where: { organizationId, isPublished: false, isCancelled: false } }),
    workspaceEvents(organizationId, { status: "live", now, limit: 1 }),
    db.registration.count({ where: { event: { organizationId } } }),
    workspaceEvents(organizationId, { status: "active", now, sort: "date", limit: 4 }),
    workspaceEvents(organizationId, { status: "completed", now, sort: "completed", limit: 4 }),
    db.registration.findMany({
      where: { event: { organizationId } },
      select: { id: true, fullName: true, createdAt: true, event: { select: { id: true, name: true } }, ticket: { select: { name: true } } },
      orderBy: { createdAt: "desc" }, take: 6,
    }),
    db.event.aggregate({ where: { organizationId, isCancelled: false }, _sum: { capacity: true, registrationsCount: true } }),
    db.organization.findUnique({ where: { id: organizationId }, select: { id: true, name: true, description: true, logoUrl: true, phone: true } }),
    workspaceCreationTrend(organizationId, start, now),
    defaultWorkspaceTrend(organizationId),
    db.event.count({ where: { organizationId, isCancelled: false, formVersion: { gt: 1 }, capacity: { not: 100 } } }),
  ]);
  const creationCounts = new Map(created.map((item) => [item.date, item.count]));
  const recentTrend = registrationTrend.trend.slice(-14);
  const createdSeries = recentTrend.map((item) => creationCounts.get(item.date) ?? 0);
  const registrationSeries = recentTrend.map((item) => item.count);
  const format = (event: (typeof upcoming.events)[number]) => {
    const availability = registrationAvailability({
      now, published: event.isPublished, cancelled: event.isCancelled,
      manuallyClosed: event.isClosed, startsAt: event.startsAt,
      registrationOpens: event.registrationOpens, registrationCloses: event.registrationCloses,
      eventRemaining: event.capacity - event.registrationsCount,
      ticketRemaining: event.tickets.map((ticket) => ticket.capacity - ticket.sold),
    });
    const labels = { unpublished: "Draft", cancelled: "Cancelled", closed: "Closed", "not-open": "Opens soon", "registration-ended": "Registration ended", "event-started": "Event started", "sold-out": "Full" };
    return {
      id: event.id, name: event.name, slug: event.slug, startsAt: event.startsAt.toISOString(),
      endsAt: event.endsAt.toISOString(), timeZone: event.timeZone, isPublished: event.isPublished,
      isClosed: event.isClosed, isCancelled: event.isCancelled, publicBanner: event.bannerUrl,
      registrationAvailability: availability.reason ? labels[availability.reason] : "Registration open",
      _count: event._count,
    };
  };
  return {
    asOf: now.toISOString(),
    registrationTrend,
    metrics: { totalEvents, publishedEvents, drafts, activeEvents: live.total, liveName: live.events[0]?.name ?? null, registrations,
      capacity: capacity._sum.capacity ?? 0, capacityUsed: capacity._sum.registrationsCount ?? 0 },
    trends: { created: createdSeries, registrations: registrationSeries },
    organization: { id: organizationId, name: profile?.name ?? "", profileComplete: Boolean(profile?.description && profile?.logoUrl && profile?.phone), customizationComplete: customized > 0 },
    upcoming: upcoming.events.map(format), past: past.events.map(format),
    recent: recent.map((item) => ({ ...item, createdAt: item.createdAt.toISOString() })),
  };
});
