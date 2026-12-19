"use client";
import { useEffect, useId, useState } from "react";
import Link from "@/components/AppLink";
import MetricValue from "@/components/MetricValue";
import type { getWorkspaceDashboard } from "@/lib/workspace-dashboard";
import { Activity, CalendarDays, Globe, Plus, Ticket, Users } from "lucide-react";
import WorkspaceIllustration from "./WorkspaceIllustration";
import RegistrationChart from "./RegistrationChart";
import { capacityUtilization } from "@/lib/capacity-utilization";
import { chartPath } from "@/lib/chart-path";
import { CapacityGauge, useCreativeMotion } from "@/components/CreativeEffects";
import { useWorkspacePreferences } from "./preferences";
import { AnimatePresence, motion as animated, useMotionValue, useSpring, useTransform } from "motion/react";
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
  asOf: string;
  registrationTrend: { trend: Array<{ date: string; count: number }>; total: number; interval: string; truncated: boolean };
  trends: { created: number[]; registrations: number[] };
  metrics: {
    totalEvents: number;
    publishedEvents: number;
    drafts: number;
    activeEvents: number;
    liveName: string | null;
    registrations: number;
    capacity: number;
    capacityUsed: number;
  };
  organization: { id: string; name: string; profileComplete: boolean; customizationComplete: boolean };
  upcoming: EventRow[];
  past: EventRow[];
  recent: Array<{
    id: string;
    fullName: string;
    createdAt: string;
    ticket: { name: string };
    event: { id: string; name: string };
  }>;
};
function Sparkline({ values }: { values: number[] }) {
  const max = Math.max(...values, 1);
  const path = chartPath(values.map((value, index) => ({ x: index * 100 / Math.max(1, values.length - 1), y: 26 - value / max * 22 })));
  return <svg className="ws-sparkline" viewBox="0 0 100 30" preserveAspectRatio="none" aria-hidden="true"><path key={path} d={path} pathLength="1" fill="none" stroke="currentColor" strokeWidth="1.5" /></svg>;
}
function WelcomeFibers() {
  const gradient = useId();
  return <svg className="ws-welcome-fibers" viewBox="0 0 500 240" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <defs><linearGradient id={gradient}>
      <stop stopColor="#779581" stopOpacity="0" />
      <stop offset=".58" stopColor="#c4ff70" stopOpacity=".65" />
      <stop offset="1" stopColor="#a8c5ff" stopOpacity=".1" />
    </linearGradient></defs>
    <g fill="none" stroke={`url(#${gradient})`} strokeWidth="1">
      {Array.from({ length: 22 }, (_, i) => <path key={i}
        d={`M-30 ${35 + i * 9} C120 ${-55 + i * 10}, 205 ${225 + i * 2}, 315 ${115 + i * 3} S450 ${10 + i * 9}, 540 ${i * 11}`} />)}
    </g>
  </svg>;
}
function relativeTime(value: string, reference: string) {
  const minutes = Math.max(0, Math.floor((Date.parse(reference) - Date.parse(value)) / 60000));
  if (minutes < 1) return "Just now";
  const [amount, unit] = minutes < 60 ? [minutes, "minute"] as const : minutes < 1440 ? [Math.floor(minutes / 60), "hour"] as const : [Math.floor(minutes / 1440), "day"] as const;
  return new Intl.RelativeTimeFormat("en", { numeric: "auto" }).format(-amount, unit);
}
export default function WorkspaceDashboard({ initial }: {
  initial: Awaited<ReturnType<typeof getWorkspaceDashboard>>;
}) {
  const [data, setData] = useState<DashboardData>(initial);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  const [onboardingDismissed, setOnboardingDismissed] = useState(false);
  const pointerX = useMotionValue(0);
  const pointerY = useMotionValue(0);
  const springX = useSpring(pointerX, { stiffness: 140, damping: 24 });
  const springY = useSpring(pointerY, { stiffness: 140, damping: 24 });
  const rotateX = useTransform(springY, [-1, 1], [5, -5]);
  const rotateY = useTransform(springX, [-1, 1], [-7, 7]);
  const frontX = useTransform(springX, [-1, 1], [-7, 7]);
  const frontY = useTransform(springY, [-1, 1], [-4, 4]);
  const backX = useTransform(springX, [-1, 1], [-3, 3]);
  const lightX = useTransform(springX, [-1, 1], ["20%", "80%"]);
  const lightY = useTransform(springY, [-1, 1], ["25%", "75%"]);
  const motion = useCreativeMotion();
  const preferences = useWorkspacePreferences();
  useEffect(() => {
    if (!motion || preferences.motion !== "full") {
      pointerX.set(0);
      pointerY.set(0);
    }
  }, [motion, preferences.motion, pointerX, pointerY]);
  useEffect(() => {
    const timer = setTimeout(() => setOnboardingDismissed(sessionStorage.getItem(`eventra-onboarding:${initial.organization.id}`) === "hidden"), 0);
    return () => clearTimeout(timer);
  }, [initial.organization.id]);
  useEffect(() => {
    if (!retry) return;
    const controller = new AbortController();
    void fetch("/api/dashboard", { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok)
          throw new Error("Your workspace could not be loaded.");
        return response.json();
      })
      .then((value) => {
        setData(value);
        setError("");
      })
      .catch((reason) => {
        if (!controller.signal.aborted) setError(reason.message);
      });
    return () => controller.abort();
  }, [retry]);
  useEffect(() => {
    let controller: AbortController | undefined;
    const refresh = () => {
      if (document.visibilityState !== "visible") return;
      controller?.abort();
      controller = new AbortController();
      const signal = controller.signal;
      void fetch("/api/dashboard", { signal, cache: "no-store" })
        .then((response) => response.ok ? response.json() : null)
        .then((value: DashboardData | null) => {
          if (value && !signal.aborted && value.organization.id === initial.organization.id) setData(value);
        })
        .catch(() => { /* Keep the last successful snapshot on background refresh. */ });
    };
    window.addEventListener("focus", refresh);
    return () => { controller?.abort(); window.removeEventListener("focus", refresh); };
  }, [initial.organization.id]);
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
  const currentWeek = data.trends.registrations.slice(7).reduce((a, b) => a + b, 0);
  const previousWeek = data.trends.registrations.slice(0, 7).reduce((a, b) => a + b, 0);
  const difference = currentWeek - previousWeek;
  const capacity = capacityUtilization(data.metrics.capacityUsed, data.metrics.capacity);
  const metrics = [
    ["Total events", data.metrics.totalEvents, CalendarDays, "/events", "Created in the last 14 days"],
    ["Published events", data.metrics.publishedEvents, Globe, "/events?status=published", `${data.metrics.drafts} drafts · ${data.metrics.publishedEvents} published`],
    ["Live right now", data.metrics.activeEvents, Activity, "/events?status=live", data.metrics.liveName ?? "No events happening now"],
    ["Registrations", data.metrics.registrations, Users, "/attendees", `${difference > 0 ? "+" : ""}${difference} vs previous 7 days`],
  ] as const;
  return (
    <div className="dashboard-workspace">
      <main className="dash-content">
        <section className="dash-welcome"
          onPointerMove={(event) => {
            if (event.pointerType !== "mouse" || !motion || preferences.motion !== "full") return;
            const rect = event.currentTarget.getBoundingClientRect();
            pointerX.set(((event.clientX - rect.left) / rect.width - .5) * 2);
            pointerY.set(((event.clientY - rect.top) / rect.height - .5) * 2);
          }}
          onPointerLeave={() => { pointerX.set(0); pointerY.set(0); }}>
          <div>
            <p className="dash-kicker">
              {new Date().toLocaleDateString("en", {
                weekday: "long",
                month: "long",
                day: "numeric",
                timeZone: "UTC",
              })}
            </p>
            <h1>Make it a moment.</h1>
            <p>
              {data.metrics.totalEvents
                ? `${data.metrics.totalEvents} ${data.metrics.totalEvents === 1 ? "event" : "events"}. One extraordinary workspace.`
                : "Your next extraordinary event starts here."}
            </p>
            <small>Welcome, {data.organization.name}</small>
            <div className="ws-welcome-actions">
              <Link className="dash-welcome-action" href="/events/new"><Plus size={16} /> Create event</Link>
              <Link className="ws-welcome-secondary" href="/events">View events ↗</Link>
            </div>
          </div>
          <div className="ws-ticket-stage" aria-hidden="true">
            <animated.div className="ws-ticket-material" style={motion && preferences.motion === "full" ? { rotateX, rotateY } : undefined}>
              <div className="ws-ticket-layer ws-ticket-ambient" />
              <animated.div className="ws-ticket-layer ws-ticket-back" style={motion && preferences.motion === "full" ? { x: backX } : undefined} />
              <animated.div className="ws-ticket-layer ws-ticket-front" style={motion && preferences.motion === "full" ? { x: frontX, y: frontY } : undefined} />
              <animated.div className="ws-ticket-light" style={{ backgroundPositionX: lightX, backgroundPositionY: lightY }} />
            </animated.div>
          </div>
          <WelcomeFibers />
        </section>
        <section className="dash-kpis">
          {metrics.map(([label, value, Icon, href, caption]) => (
            <Link className="dash-kpi ws-kpi-link" data-surface-light href={href} key={label}>
              <span className="surface-light" aria-hidden="true" />
              <div className="dash-kpi-head">
                {label}
                <Icon size={19} />
              </div>
              <MetricValue value={value} label={label} />
              {label === "Total events" && <Sparkline values={data.trends.created} />}
              {label === "Registrations" && <Sparkline values={data.trends.registrations} />}
              {label === "Published events" && <span className="ws-kpi-distribution" aria-hidden="true"><i style={{ width: `${data.metrics.publishedEvents / Math.max(1, data.metrics.publishedEvents + data.metrics.drafts) * 100}%` }} /></span>}
              {label === "Live right now" && <span className="ws-kpi-live" aria-hidden="true"><i /> {value ? "Live" : "Idle"}</span>}
              <small>{caption} ↗</small>
            </Link>
          ))}
        </section>
        {!onboardingDismissed &&
          (!data.organization.profileComplete ||
            !data.metrics.publishedEvents || !data.organization.customizationComplete) && (
            <section className="dash-panel ws-onboarding">
              <h2>{data.metrics.totalEvents ? "Complete your workspace." : "Your stage is waiting."}</h2>
              <p>{data.metrics.totalEvents ? "Finish the remaining steps to complete setup." : "Build your first event in a few simple steps."}</p>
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
                <li>{data.organization.customizationComplete ? "✓ Registration and capacity customized" : "Customize registration fields and ticket capacity"}</li>
                <li>
                  {data.metrics.publishedEvents
                    ? "✓ First event published"
                    : "Review and publish your event"}
                </li>
              </ol>
              {!data.metrics.totalEvents && <Link className="dash-welcome-action" href="/events/new">Create your first event →</Link>}
              <Link href="/templates">Explore page templates</Link>
              <button
                className="text-button"
                onClick={() => {
                  sessionStorage.setItem(
                    `eventra-onboarding:${data.organization.id}`,
                    "hidden",
                  );
                  setOnboardingDismissed(true);
                }}
              >
                Dismiss onboarding
              </button>
            </section>
          )}
        <div className="ws-insights">
        <RegistrationChart initial={data.registrationTrend} />
        <section className="dash-panel ws-capacity">
          <div>
            <p className="dash-kicker">ROOM TO GROW</p>
            <h2>
              {capacity.state === "configured" ? `${capacity.label} capacity used` : capacity.label}
            </h2>
            <p>
              {capacity.state === "configured" ? <>{data.metrics.capacityUsed.toLocaleString()} registrations across{" "}
              {data.metrics.capacity.toLocaleString()} places in non-cancelled
              events.</> : capacity.state === "unset" ? "Set a capacity on your events to track available places." : "Capacity data could not be calculated."}
            </p>
          </div>
          <CapacityGauge used={data.metrics.capacityUsed} capacity={data.metrics.capacity} />
        </section>
        </div>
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
                <WorkspaceIllustration kind="calendar" />
                No upcoming events. <Link href="/events/new">Create one →</Link>
              </div>
            )}
            <Link href="/events">View all events →</Link>
          </section>
          <section className="dash-panel">
            <h2>Latest sign-ups</h2>
            <AnimatePresence initial={false}>
              {data.recent.map((item) => (
                <animated.article className="dash-recent-row" key={item.id}
                  initial={motion && preferences.motion === "full" ? { opacity: 0, y: 6 } : false}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: motion && preferences.motion === "full" ? .22 : 0 }}>
                  <span className="dash-person">
                    {item.fullName.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase()}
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
                    {relativeTime(item.createdAt, data.asOf)}
                  </time>
                  <Link className="ws-activity-action" href={`/events/${item.event.id}/participants`} aria-label={`View registrations for ${item.event.name}`}>↗</Link>
                </animated.article>
              ))}
            </AnimatePresence>
            {!data.recent.length && (
              <div className="dash-empty">
                <WorkspaceIllustration kind="people" />
                Your activity will appear here when people register.
              </div>
            )}
            <Link href="/attendees">View all attendees →</Link>
          </section>
        </div>
        <section className="dash-panel ws-history">
          <div className="dash-panel-head"><h2>Recently completed events</h2><Link href="/events?status=completed">Event history →</Link></div>
          {data.past.length ? data.past.map((event) => (
            <Link className="dash-event-row" key={event.id} href={`/events/${event.id}`}>
              <span className="dash-event-image"><CalendarDays size={20} /></span>
              <span className="dash-event-copy"><b>{event.name}</b><small>{new Date(event.endsAt).toLocaleDateString("en", { timeZone: event.timeZone })} · {event._count.registrations} registered</small></span>
              <span className="dash-status">{event.isCancelled ? "Cancelled" : "Completed"}</span>
            </Link>
          )) : <div className="dash-empty"><WorkspaceIllustration kind="history" />Completed events will appear here. <Link href="/events?status=completed">View history →</Link></div>}
        </section>
      </main>
    </div>
  );
}
