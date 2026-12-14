"use client";
import { useEffect, useState } from "react";
import Link from "@/components/AppLink";
import LoadingSurface from "@/components/LoadingSurface";
import MetricValue from "@/components/MetricValue";
import RegistrationChart from "@/components/workspace/RegistrationChart";
import { CalendarDays, Plus, Ticket } from "lucide-react";
type EventRow = {
  id: string;
  name: string;
  startsAt: string;
  endsAt: string;
  timeZone: string;
  registrationAvailability: string;
  isPublished: boolean;
  isClosed: boolean;
  isCancelled: boolean;
  publicBanner?: string | null;
  _count: { registrations: number };
};
type DashboardData = {
  metrics: {
    totalEvents: number;
    publishedEvents: number;
    activeEvents: number;
    registrations: number;
    capacity: number;
    capacityUsed: number;
  };
  organization: { name: string; profileComplete: boolean };
  upcoming: EventRow[];
  past: EventRow[];
  recent: Array<{
    id: string;
    fullName: string;
    createdAt: string;
    ticket: { name: string };
    event: { name: string };
  }>;
};
export default function Dashboard() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  const [onboardingDismissed, setOnboardingDismissed] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    void fetch("/api/dashboard", { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok)
          throw new Error("Your workspace could not be loaded.");
        return response.json();
      })
      .then((value) => {
        setData(value);
        setOnboardingDismissed(
          sessionStorage.getItem(
            `eventra-onboarding:${value.organization.name}`,
          ) === "hidden",
        );
        setError("");
      })
      .catch((reason) => {
        if (!controller.signal.aborted) setError(reason.message);
      });
    return () => controller.abort();
  }, [retry]);
  if (error)
    return (
      <main className="ws-page">
        <p role="alert">{error}</p>
        <button
          onClick={() => {
            setError("");
            setRetry(retry + 1);
          }}
        >
          Try again
        </button>
      </main>
    );
  if (!data)
    return (
      <main className="ws-page">
        <LoadingSurface kind="dashboard" />
      </main>
    );
  const metrics = [
    ["Total events", data.metrics.totalEvents],
    ["Published events", data.metrics.publishedEvents],
    ["Live right now", data.metrics.activeEvents],
    ["Registrations", data.metrics.registrations],
  ] as const;
  return (
    <div className="dashboard-workspace">
      <main className="dash-content">
        <section className="dash-welcome">
          <div>
            <p className="dash-kicker">
              {new Date().toLocaleDateString("en", {
                weekday: "long",
                month: "long",
                day: "numeric",
              })}
            </p>
            <h1>Make it a moment.</h1>
            <p>
              {data.metrics.totalEvents
                ? `${data.metrics.totalEvents} events. One extraordinary workspace.`
                : "Your next extraordinary event starts here."}
            </p>
            <small>Welcome, {data.organization.name}</small>
          </div>
          <Link className="dash-welcome-action" href="/events/new">
            <Plus size={16} />
            Create event
          </Link>
          <Link className="ws-welcome-secondary" href="/events">
            View events ↗
          </Link>
          <div className="ws-welcome-art" aria-hidden="true">
            <div className="ws-orbit" />
            <div className="ws-art-ticket">
              <span>EVENTRA</span>
              <b>
                ALL
                <br />
                ACCESS
              </b>
              <small>MAKE IT A MOMENT</small>
              <i>|||| ||| || |||| |||</i>
            </div>
            <div className="ws-art-ticket ws-art-ticket-back" />
          </div>
        </section>
        <section className="dash-kpis">
          {metrics.map(([label, value]) => (
            <article className="dash-kpi" key={label}>
              <div className="dash-kpi-head">
                {label}
                <Ticket size={16} />
              </div>
              <MetricValue value={value} label={label} />
              <small>Across your organization</small>
            </article>
          ))}
        </section>
        {!onboardingDismissed &&
          (!data.organization.profileComplete ||
            !data.metrics.publishedEvents) && (
            <section className="dash-panel ws-onboarding">
              <h2>Your stage is waiting.</h2>
              <p>Build your first event in a few simple steps.</p>
              <ol>
                <li>
                  <Link href="/organization/settings">
                    {data.organization.profileComplete
                      ? "✓ Organization profile complete"
                      : "Complete your organization profile"}
                  </Link>
                </li>
                <li>
                  <Link href="/events/new">
                    {data.metrics.totalEvents
                      ? "✓ First event created"
                      : "Create an event and select a page design"}
                  </Link>
                </li>
                <li>Customize registration fields and ticket capacity</li>
                <li>
                  {data.metrics.publishedEvents
                    ? "✓ First event published"
                    : "Review and publish your event"}
                </li>
              </ol>
              <Link className="dash-welcome-action" href="/events/new">
                Create your first event →
              </Link>
              <Link href="/templates">Explore page templates</Link>
              <button
                className="text-button"
                onClick={() => {
                  sessionStorage.setItem(
                    `eventra-onboarding:${data.organization.name}`,
                    "hidden",
                  );
                  setOnboardingDismissed(true);
                }}
              >
                Dismiss onboarding
              </button>
            </section>
          )}
        <RegistrationChart />
        <section className="dash-panel ws-capacity">
          <div>
            <p className="dash-kicker">ROOM TO GROW</p>
            <h2>
              {data.metrics.capacity
                ? Math.round(
                    (data.metrics.capacityUsed / data.metrics.capacity) * 100,
                  )
                : 0}
              % capacity used
            </h2>
            <p>
              {data.metrics.capacityUsed.toLocaleString()} registrations across{" "}
              {data.metrics.capacity.toLocaleString()} places in non-cancelled
              events.
            </p>
          </div>
          <progress
            aria-label="Organization capacity used"
            max={data.metrics.capacity || 1}
            value={data.metrics.capacityUsed}
          />
        </section>
        <div className="dash-grid dash-grid-bottom">
          <section className="dash-panel">
            <div className="dash-panel-head">
              <h2>Upcoming & happening</h2>
              <Link href="/calendar">
                <CalendarDays size={16} />
                Open calendar
              </Link>
            </div>
            {data.upcoming.length ? (
              data.upcoming.map((event) => (
                <Link
                  className="dash-event-row"
                  href={`/events/${event.id}`}
                  key={event.id}
                >
                  <span
                    className="dash-event-image dash-event-fallback"
                    style={
                      event.publicBanner
                        ? {
                            backgroundImage: `url("${event.publicBanner}")`,
                            backgroundSize: "cover",
                          }
                        : undefined
                    }
                  >
                    <Ticket size={20} />
                  </span>
                  <span className="dash-event-copy">
                    <b>{event.name}</b>
                    <small>
                      {new Date(event.startsAt).toLocaleDateString("en", {
                        timeZone: event.timeZone,
                      })}{" "}
                      · {event._count.registrations} registered
                    </small>
                  </span>
                  <span className="dash-status">
                    {event.registrationAvailability}
                  </span>
                </Link>
              ))
            ) : (
              <div className="dash-empty">
                No upcoming events. <Link href="/events/new">Create one →</Link>
              </div>
            )}
            <Link href="/events">View all events →</Link>
          </section>
          <section className="dash-panel">
            <h2>Latest sign-ups</h2>
            {data.recent.length ? (
              data.recent.map((item) => (
                <article className="dash-recent-row" key={item.id}>
                  <span className="dash-person">
                    {item.fullName.slice(0, 1)}
                  </span>
                  <span>
                    <b>{item.fullName}</b>
                    <small>
                      {item.event.name} · {item.ticket.name}
                    </small>
                  </span>
                  <time
                    dateTime={item.createdAt}
                    title={new Date(item.createdAt).toLocaleString()}
                  >
                    {new Date(item.createdAt).toLocaleDateString()}
                  </time>
                </article>
              ))
            ) : (
              <div className="dash-empty">
                Your activity will appear here when people register.
              </div>
            )}
            <Link href="/attendees">View all attendees →</Link>
          </section>
        </div>
      </main>
    </div>
  );
}
