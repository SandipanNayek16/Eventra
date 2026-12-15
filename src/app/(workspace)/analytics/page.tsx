import { getOrganization } from "@/lib/session";
import { db } from "@/lib/db";
import { redirect } from "next/navigation";
import Link from "@/components/AppLink";
import RegistrationChart from "@/components/workspace/RegistrationChart";
import DistributionRing from "@/components/workspace/DistributionRing";
export default async function AnalyticsPage() {
  const org = await getOrganization();
  if (!org) redirect("/login");
  const [registrations, totalEvents, capacity, events, published, drafts] =
    await Promise.all([
      db.registration.count({ where: { event: { organizationId: org.id } } }),
      db.event.count({ where: { organizationId: org.id } }),
      db.event.aggregate({
        where: { organizationId: org.id, isCancelled: false },
        _sum: { capacity: true },
      }),
      db.event.findMany({
        where: { organizationId: org.id },
        orderBy: { registrationsCount: "desc" },
        take: 20,
        select: {
          id: true,
          name: true,
          registrationsCount: true,
          capacity: true,
        },
      }),
      db.event.count({
        where: {
          organizationId: org.id,
          isPublished: true,
          isCancelled: false,
        },
      }),
      db.event.count({
        where: {
          organizationId: org.id,
          isPublished: false,
          isCancelled: false,
        },
      }),
    ]);
  return (
    <main className="ws-page">
      <header>
        <p>ORGANIZATION ANALYTICS</p>
        <h1>Every gathering counts.</h1>
        <p>Actual registration and event totals for your workspace.</p>
      </header>
      <div className="ws-event-grid">
        <article className="ws-event-card">
          <div />
          <div>
            <h2>{registrations.toLocaleString()}</h2>
            <p>Total registrations</p>
          </div>
        </article>
        <article className="ws-event-card">
          <div />
          <div>
            <h2>{totalEvents}</h2>
            <p>Total events</p>
          </div>
        </article>
        <article className="ws-event-card">
          <div />
          <div>
            <h2>{capacity._sum.capacity ?? 0}</h2>
            <p>Capacity across non-cancelled events</p>
          </div>
        </article>
      </div>
      <section className="ws-preferences">
        <h2>Publishing overview</h2>
        <p>
          {published} published · {drafts} drafts ·{" "}
          {totalEvents - published - drafts} cancelled
        </p>
        <progress
          aria-label="Published proportion of all events"
          max={totalEvents || 1}
          value={published}
        />
        <DistributionRing label="Event publishing status" items={[
          { label: "Published", value: published },
          { label: "Drafts", value: drafts },
          { label: "Cancelled", value: totalEvents - published - drafts },
        ]} />
      </section>
      <RegistrationChart />
      <h2>Registration distribution</h2>
      <p>
        Top 20 events by registration count. Open an event for date filters and
        ticket analytics.
      </p>
      <div className="ws-event-grid">
        {events.map((event) => (
          <article key={event.id} className="ws-event-card">
            <div />
            <div>
              <h2>{event.name}</h2>
              <progress
                aria-label={`${event.name} capacity`}
                value={event.registrationsCount}
                max={event.capacity || 1}
              />
              <p>
                {event.registrationsCount} / {event.capacity} registered
              </p>
              <Link href={`/events/${event.id}/analytics`}>
                Explore analytics →
              </Link>
            </div>
          </article>
        ))}
      </div>
      {!events.length && (
        <div className="ws-empty">
          Create and publish your first event to start collecting registrations.
        </div>
      )}
    </main>
  );
}
