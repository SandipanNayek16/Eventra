"use client";
import "./activity.css";
import LoadingSurface from "@/components/LoadingSurface";
import { useEffect, useState } from "react";
import Link from "@/components/AppLink";
import { useRouter } from "next/navigation";
import { ArrowUpRight, Plus } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import AppNav from "@/components/AppNav";
import MetricValue from "@/components/MetricValue";
type Dash = {
  metrics: { totalEvents: number; activeEvents: number; registrations: number };
  upcoming: Array<{
    id: string;
    name: string;
    startsAt: string;
    slug: string;
    publicBanner?:string|null;
    isPublished: boolean;
    isClosed: boolean;
    isCancelled: boolean;
    _count: { registrations: number };
  }>;
  past: Array<{
    id: string;
    name: string;
    startsAt: string;
    isPublished: boolean;
    isClosed: boolean;
    isCancelled: boolean;
    _count: { registrations: number };
  }>;
  recent: Array<{
    id: string;
    publicId: string;
    fullName: string;
    email: string;
    createdAt: string;
    ticket: { name: string };
    event: { name: string; slug: string };
  }>;
};
const date = (s: string) =>
  new Intl.DateTimeFormat("en", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(new Date(s));
export default function Dashboard() {
  const router = useRouter();
  const prefersReducedMotion = useReducedMotion();
  const reveal = { duration: prefersReducedMotion ? 0 : 0.42, ease: [0.22, 1, 0.36, 1] as const };
  const [data, setData] = useState<Dash | null>(null),
    [name, setName] = useState(""),
    [error, setError] = useState("");
  useEffect(() => {
    Promise.all([fetch("/api/dashboard"), fetch("/api/session")])
      .then(async ([a, b]) => {
        if (a.status === 401) {
          router.push("/login");
          return;
        }
        const x = await a.json(),
          y = await b.json();
        if (!a.ok) {
          setError(x.error);
          return;
        }
        setData(x);
        setName(y.organization?.name ?? "");
      })
      .catch(() => setError("We could not load your workspace."));
  }, [router]);
  return (
    <div className="app-shell">
      <AppNav name={name} />
      <main className="app-wrap">
        <motion.div className="page-head" initial={prefersReducedMotion ? false : { opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={reveal}>
          <div>
            <p className="eyebrow">YOUR EVENT DESK / OVERVIEW</p>
            <h1>Good things start here.</h1>
            <p>Here’s what’s happening across your events.</p>
          </div>
          <Link className="button-primary" href="/events/new">
            <Plus size={15} /> Create an event
          </Link>
        </motion.div>
        {error && <div className="error">{error}</div>}
        {!data ? (
          error ? null : <LoadingSurface kind="dashboard" />
        ) : (
          <>
            <motion.section className="metric-grid" initial="hidden" animate="visible" variants={{ hidden: {}, visible: { transition: { staggerChildren: prefersReducedMotion ? 0 : 0.07 } } }}>
              <motion.div className="metric-card" variants={{ hidden: { opacity: 0, y: 14 }, visible: { opacity: 1, y: 0 } }} transition={reveal} whileHover={prefersReducedMotion ? undefined : { y: -3 }}>
                <span>EVENTS CREATED</span>
                <MetricValue value={data.metrics.totalEvents} label="events created" />
              </motion.div>
              <motion.div className="metric-card" variants={{ hidden: { opacity: 0, y: 14 }, visible: { opacity: 1, y: 0 } }} transition={reveal} whileHover={prefersReducedMotion ? undefined : { y: -3 }}>
                <span>LIVE RIGHT NOW</span>
                <MetricValue value={data.metrics.activeEvents} label="live events" />
              </motion.div>
              <motion.div className="metric-card" variants={{ hidden: { opacity: 0, y: 14 }, visible: { opacity: 1, y: 0 } }} transition={reveal} whileHover={prefersReducedMotion ? undefined : { y: -3 }}>
                <span>PEOPLE JOINING IN</span>
                <MetricValue value={data.metrics.registrations} label="registrations" />
              </motion.div>
            </motion.section>
            <motion.section className="panel" initial={prefersReducedMotion ? false : { opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ ...reveal, delay: prefersReducedMotion ? 0 : 0.18 }}>
              <div className="panel-title">
                <h2>Coming up</h2>
                <Link href="/events/new">
                  New event <ArrowUpRight size={13} />
                </Link>
              </div>
              {data.upcoming.length ? (
                <div className="event-list">
                  {data.upcoming.map((e) => (
                    <div key={e.id} className="dashboard-listing">
                      {e.publicBanner && <Link className="event-art" prefetch={false} href={"/event/"+e.slug} aria-label={"View public page for "+e.name}>
                        <span data-card-art style={{backgroundImage:"url("+JSON.stringify(e.publicBanner)+")"}}/>
                      </Link>}
                    <Link
                      className="event-row"
                      href={`/events/${e.id}`}
                      key={e.id}
                    >
                      <div>
                        <strong>{e.name}</strong>
                        <small>{date(e.startsAt)}</small>
                      </div>
                      <span>{e._count.registrations} registered</span>
                      <span className={e.isPublished && !e.isCancelled ? "status" : "status draft"}>
                        {e.isCancelled ? "CANCELLED" : e.isClosed ? "CLOSED" : e.isPublished ? "LIVE" : "DRAFT"}
                      </span>
                      <span className="muted">Manage →</span>
                    </Link>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="empty">
                  Your next great gathering is one idea away.
                </div>
              )}
            </motion.section>
            <motion.section className="panel" initial={prefersReducedMotion ? false : { opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ ...reveal, delay: prefersReducedMotion ? 0 : 0.25 }}>
              <div className="panel-title"><h2>Past gatherings</h2><span className="muted">Your event history</span></div>
              {data.past.length ? <div className="event-list">{data.past.map((e) => (
                <Link className="event-row" href={`/events/${e.id}`} key={e.id}>
                  <div><strong>{e.name}</strong><small>{date(e.startsAt)}</small></div>
                  <span>{e._count.registrations} registered</span>
                  <span className={e.isCancelled ? "status draft" : "status"}>{e.isCancelled ? "CANCELLED" : "COMPLETE"}</span>
                  <span className="muted">Manage →</span>
                </Link>
              ))}</div> : <div className="empty">Past events will be collected here.</div>}
            </motion.section>
            <motion.div className="grid-two" initial={prefersReducedMotion ? false : { opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ ...reveal, delay: prefersReducedMotion ? 0 : 0.32 }}>
              <section className="panel">
                <div className="panel-title">
                  <h2>Latest sign-ups</h2>
                  <span className="muted">Across your events</span>
                </div>
                {data.recent.length ? (
                  <div className="list-simple recent-activity">
                    {data.recent.map((r) => (
                      <div key={r.id}>
                        <div>
                          <strong>{r.fullName}</strong>
                          <small className="muted">
                            {r.event.name} · {r.ticket.name}
                          </small>
                        </div>
                        <span>{date(r.createdAt)}</span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="empty">
                    New registrations will show up here.
                  </div>
                )}
              </section>
              <section className="panel">
                <div className="panel-title">
                  <h2>A few quick notes</h2>
                </div>
                <div className="list-simple">
                  <div>
                    <strong>It’s all free.</strong>
                    <span>Tickets never need payment.</span>
                  </div>
                  <div>
                    <strong>Your workspace, your events.</strong>
                    <span>Only your team can manage them.</span>
                  </div>
                  <div>
                    <strong>Make a page your own.</strong>
                    <span>Publish when you’re ready.</span>
                  </div>
                </div>
              </section>
            </motion.div>
          </>
        )}
      </main>
    </div>
  );
}
