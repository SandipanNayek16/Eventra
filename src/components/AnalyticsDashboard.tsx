"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent, type PointerEvent } from "react";
import { ChartCrosshair, chartPointerX, useChartCursor } from "@/components/ChartCursor";
import Link from "@/components/AppLink";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { useCreativeMotion } from "@/components/CreativeEffects";
import AppNav from "@/components/AppNav";
import MetricValue from "@/components/MetricValue";
import { motionEase } from "@/lib/motion";
import { useWorkspacePreferences } from "@/components/workspace/preferences";
import DistributionRing from "@/components/workspace/DistributionRing";

type Range = "7d" | "30d" | "all" | "custom";
type Payload = {
  event: { id: string; name: string; timeZone: string };
  range: { preset: Range; from: string; to: string };
  total: number;
  trend: Array<{ date: string; count: number }>;
  granularity: "day" | "week";
  ticketDistribution: Array<{
    id: string;
    name: string;
    count: number;
    sold: number;
    capacity: number;
  }>;
  capacity: number;
  registrationsAllTime: number;
  remainingSeats: number;
  utilization: number;
  recent: Array<{
    fullName: string;
    createdAt: string;
    ticket: { name: string };
  }>;
  truncated: boolean;
};

function TrendChart({
  points,
  granularity,
  reducedMotion,
  cursorMotion,
}: {
  points: Payload["trend"];
  granularity: Payload["granularity"];
  reducedMotion: boolean;
  cursorMotion: boolean;
}) {
  const width = 960;
  const height = 250;
  const max = Math.max(1, ...points.map((point) => point.count));
  const coords = points.map((point, index) => ({
    x:
      points.length < 2
        ? width / 2
        : 24 + (index * (width - 48)) / (points.length - 1),
    y: height - 24 - (point.count / max) * (height - 48),
  }));
  const polyline = coords.map(({ x, y }) => `${x},${y}`).join(" ");
  const area = coords.length
    ? `M ${coords[0].x} ${height - 24} L ${coords.map(({ x, y }) => `${x} ${y}`).join(" L ")} L ${coords.at(-1)!.x} ${height - 24} Z`
    : "";
  const [selected, setSelected] = useState<number | null>(null);
  const index = selected !== null && selected < coords.length ? selected : null;
  const cursor = useChartCursor(index === null ? 24 : coords[index].x,
    index === null ? height - 24 : coords[index].y, index !== null, !cursorMotion, width);
  function selectPoint(event: PointerEvent<SVGSVGElement>) {
    const position = chartPointerX(event.currentTarget, event.clientX, event.clientY);
    if (position === null || !coords.length) return;
    const nearest = coords.length < 2 ? 0 : Math.round((position - 24) / (width - 48) * (coords.length - 1));
    setSelected(Math.max(0, Math.min(coords.length - 1, nearest)));
  }
  return (
    <div className="analytics-chart-frame">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label={`${granularity === "day" ? "Daily" : "Weekly"} registrations chart`}
        onPointerMove={selectPoint}
        onPointerDown={selectPoint}
        onPointerLeave={() => setSelected(null)}
      >
        <desc>
          Registrations in the selected date range, grouped by the event
          timezone.
        </desc>
        {[0, 1, 2, 3].map((row) => (
          <line
            key={row}
            x1="24"
            x2={width - 24}
            y1={35 + row * 56}
            y2={35 + row * 56}
            className="analytics-grid-line"
          />
        ))}
        {area && (
          <motion.path
            d={area}
            className="analytics-chart-area"
            initial={reducedMotion ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: reducedMotion ? 0 : 0.5 }}
          />
        )}
        {polyline && (
          <motion.polyline
            points={polyline}
            className="analytics-chart-line"
            initial={reducedMotion ? false : { pathLength: 0 }}
            animate={{ pathLength: 1 }}
            transition={{
              duration: reducedMotion ? 0 : 0.48,
              ease: [0.22, 1, 0.36, 1],
            }}
          />
        )}
        {coords.map(({ x, y }, index) => (
          <circle
            key={`${points[index].date}-${index}`}
            cx={x}
            cy={y}
            r="4"
            className="analytics-chart-point"
          >
            <title>
              {points[index].date}: {points[index].count} registrations
            </title>
          </circle>
        ))}
        {index !== null && <ChartCrosshair cursor={cursor} top={24} bottom={height - 24} />}
      </svg>
      <div className="analytics-chart-axis">
        <span>{points[0]?.date ?? ""}</span>
        <span>{points.at(-1)?.date ?? ""}</span>
      </div>
      {!!points.length && <label className="chart-point-control">Explore data points
        <input type="range" min={0} max={points.length - 1} value={index ?? 0}
          aria-valuetext={index === null ? undefined : `${points[index].date}: ${points[index].count} registrations`}
          onFocus={() => setSelected(0)} onChange={(event) => setSelected(Number(event.target.value))} />
      </label>}
      {index !== null && <output className="chart-point-readout">
        {points[index].date} · {points[index].count} registrations
      </output>}
    </div>
  );
}

export default function AnalyticsDashboard({ eventId }: { eventId: string }) {
  const router = useRouter();
  const motionAllowed = useCreativeMotion();
  const workspacePreferences = useWorkspacePreferences();
  const prefersReducedMotion =
    !motionAllowed || workspacePreferences.motion === "reduced";
  const [range, setRange] = useState<Range>("30d");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [data, setData] = useState<Payload | null>(null);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState("");
  const pending = useRef<AbortController | null>(null);
  const requestData = useCallback(
    async (requestedRange: Range, customFrom: string, customTo: string, signal: AbortSignal) => {
      const query = new URLSearchParams({ range: requestedRange });
      if (requestedRange === "custom") {
        query.set("from", customFrom);
        query.set("to", customTo);
      }
      const response = await fetch(
        `/api/events/${encodeURIComponent(eventId)}/analytics?${query}`, { signal, cache: "no-store" },
      );
      const result = await response.json();
      if (response.status === 401) {
        router.push("/login");
        return null;
      }
      if (!response.ok)
        throw new Error(result.error ?? "Analytics are unavailable.");
      return result as Payload;
    },
    [eventId, router],
  );
  const load = useCallback(
    async (requestedRange: Range, customFrom: string, customTo: string) => {
      pending.current?.abort();
      const controller = new AbortController();
      pending.current = controller;
      try {
        const result = await requestData(requestedRange, customFrom, customTo, controller.signal);
        if (result && !controller.signal.aborted) setData(result);
      } catch (caught) {
        if (controller.signal.aborted) return;
        setError(
          caught instanceof Error
            ? caught.message
            : "Analytics are unavailable.",
        );
      } finally {
        if (!controller.signal.aborted) setBusy(false);
      }
    },
    [requestData],
  );
  useEffect(() => {
    const controller = new AbortController();
    pending.current = controller;
    void requestData("30d", "", "", controller.signal)
      .then((result) => { if (result && !controller.signal.aborted) setData(result); })
      .catch((caught: unknown) => {
        if (!controller.signal.aborted) setError(caught instanceof Error ? caught.message : "Analytics are unavailable.");
      })
      .finally(() => { if (!controller.signal.aborted) setBusy(false); });
    return () => {
      controller.abort();
      pending.current?.abort();
    };
  }, [requestData]);

  function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    void load(range, from, to);
  }
  const maxTicketCount = Math.max(
    1,
    ...(data?.ticketDistribution.map((item) => item.count) ?? []),
  );

  return (
    <div className="app-shell">
      <AppNav name="Event analytics" />
      <main className="app-wrap analytics-page">
        <div className="page-head">
          <div>
            <p className="eyebrow">
              EVENT PERFORMANCE / {data?.event.timeZone ?? "LOCAL TIME"}
            </p>
            <h1>{data?.event.name ?? "Event analytics"}</h1>
            <p>
              Registration patterns and seat utilization from real attendee
              records.
            </p>
          </div>
          <Link className="button-secondary" href={`/events/${eventId}`}>
            Back to event
          </Link>
        </div>
        <form className="analytics-filter panel" onSubmit={submit}>
          <label className="field">
            Date range
            <select
              value={range}
              onChange={(event) => setRange(event.target.value as Range)}
            >
              <option value="7d">Last 7 days</option>
              <option value="30d">Last 30 days</option>
              <option value="all">All time</option>
              <option value="custom">Custom range</option>
            </select>
          </label>
          <AnimatePresence initial={false}>
            {range === "custom" && (
              <motion.label
                key="custom-from"
                className="field"
                initial={prefersReducedMotion ? false : { opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={prefersReducedMotion ? undefined : { opacity: 0, y: -6 }}
                transition={{ duration: prefersReducedMotion ? 0 : 0.2 }}
              >
                From
                <input
                  type="date"
                  value={from}
                  onChange={(event) => setFrom(event.target.value)}
                  required
                />
              </motion.label>
            )}
          </AnimatePresence>
          <AnimatePresence initial={false}>
            {range === "custom" && (
              <motion.label
                key="custom-to"
                className="field"
                initial={prefersReducedMotion ? false : { opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={prefersReducedMotion ? undefined : { opacity: 0, y: -6 }}
                transition={{ duration: prefersReducedMotion ? 0 : 0.24 }}
              >
                To
                <input
                  type="date"
                  value={to}
                  onChange={(event) => setTo(event.target.value)}
                  required
                />
              </motion.label>
            )}
          </AnimatePresence>
          <button
            className="button-primary"
            type="submit"
            disabled={busy || (range === "custom" && (!from || !to))}
          >
            {busy ? "Updating…" : "Apply range"}
          </button>
        </form>
        {error && (
          <div className="error" role="alert">
            {error}
          </div>
        )}
        {busy && data && <p role="status">Updating analytics…</p>}
        {busy && !data ? (
          <div className="panel empty" aria-busy="true">
            Loading event analytics…
          </div>
        ) : (
          data && (
            <>
              <motion.section
                className="metric-grid analytics-metrics"
                initial="hidden"
                animate="visible"
                variants={{
                  hidden: {},
                  visible: {
                    transition: {
                      staggerChildren: prefersReducedMotion ? 0 : 0.06,
                    },
                  },
                }}
              >
                <motion.div
                  className="metric-card"
                  variants={{
                    hidden: { opacity: 0, y: 10 },
                    visible: { opacity: 1, y: 0 },
                  }}
                  transition={{
                    duration: prefersReducedMotion ? 0 : 0.36,
                    ease: motionEase.out,
                  }}
                >
                  <span>IN SELECTED PERIOD</span>
                  <MetricValue
                    value={data.total}
                    label="registrations in selected period"
                  />
                </motion.div>
                <motion.div
                  className="metric-card"
                  variants={{
                    hidden: { opacity: 0, y: 10 },
                    visible: { opacity: 1, y: 0 },
                  }}
                  transition={{
                    duration: prefersReducedMotion ? 0 : 0.36,
                    ease: motionEase.out,
                  }}
                >
                  <span>ALL TIME</span>
                  <MetricValue
                    value={data.registrationsAllTime}
                    label="total registrations"
                  />
                </motion.div>
                <motion.div
                  className="metric-card"
                  variants={{
                    hidden: { opacity: 0, y: 10 },
                    visible: { opacity: 1, y: 0 },
                  }}
                  transition={{
                    duration: prefersReducedMotion ? 0 : 0.36,
                    ease: motionEase.out,
                  }}
                >
                  <span>SEATS REMAINING</span>
                  <MetricValue
                    value={data.remainingSeats}
                    label="seats remaining"
                  />
                </motion.div>
                <motion.div
                  className="metric-card"
                  variants={{
                    hidden: { opacity: 0, y: 10 },
                    visible: { opacity: 1, y: 0 },
                  }}
                  transition={{
                    duration: prefersReducedMotion ? 0 : 0.36,
                    ease: motionEase.out,
                  }}
                >
                  <span>CAPACITY USED</span>
                  <strong>{data.utilization}%</strong>
                  <div className="analytics-capacity">
                    <motion.span
                      initial={prefersReducedMotion ? false : { width: 0 }}
                      animate={{ width: `${data.utilization}%` }}
                      transition={{
                        duration: prefersReducedMotion ? 0 : 0.7,
                        ease: motionEase.out,
                      }}
                    />
                  </div>
                </motion.div>
              </motion.section>
              <div className="grid-two analytics-content">
                <motion.section
                  className="panel analytics-trend"
                  initial={prefersReducedMotion ? false : { opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{
                    duration: prefersReducedMotion ? 0 : 0.36,
                    ease: motionEase.out,
                  }}
                >
                  <div className="panel-title">
                    <h2>
                      {data.granularity === "day" ? "Daily" : "Weekly"}{" "}
                      registrations
                    </h2>
                    <span className="muted">
                      {data.range.from} — {data.range.to}
                    </span>
                  </div>
                  {data.total ? (
                    <TrendChart
                      points={data.trend}
                      granularity={data.granularity}
                      reducedMotion={Boolean(prefersReducedMotion)}
                      cursorMotion={Boolean(motionAllowed && workspacePreferences.motion === "full")}
                    />
                  ) : (
                    <div className="empty">
                      No registrations in this date range yet.
                    </div>
                  )}
                  <details className="analytics-data-table">
                    <summary>View chart data</summary>
                    <div className="table-scroll">
                      <table>
                        <caption className="sr-only">
                          {data.granularity === "day" ? "Daily" : "Weekly"}{" "}
                          registrations in {data.event.timeZone}
                        </caption>
                        <thead>
                          <tr>
                            <th scope="col">Date</th>
                            <th scope="col">Registrations</th>
                          </tr>
                        </thead>
                        <tbody>
                          {data.trend.map((point) => (
                            <tr key={point.date}>
                              <th scope="row">{point.date}</th>
                              <td>{point.count}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </details>
                  {data.truncated && (
                    <p className="help">
                      The range contains more records than the chart limit;
                      displayed totals are bounded to the latest 100,000
                      records.
                    </p>
                  )}
                </motion.section>
                <motion.section
                  className="panel"
                  initial={prefersReducedMotion ? false : { opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{
                    duration: prefersReducedMotion ? 0 : 0.42,
                    delay: prefersReducedMotion ? 0 : 0.08,
                    ease: motionEase.out,
                  }}
                >
                  <div className="panel-title">
                    <h2>Ticket mix</h2>
                    <span className="muted">{data.total} total in range</span>
                  </div>
                  {data.ticketDistribution.length ? (
                    <div className="analytics-ticket-list">
                      <DistributionRing label="Ticket registrations in selected period" items={data.ticketDistribution.map((item) => ({ label: item.name, value: item.count }))} />
                      {data.ticketDistribution.map((item) => (
                        <motion.div
                          className="analytics-ticket-row"
                          key={item.id}
                          layout={prefersReducedMotion ? false : "position"}
                        >
                          <div className="analytics-ticket-heading">
                            <strong>{item.name}</strong>
                            <span>
                              {item.count} / {item.sold} all-time sold
                            </span>
                          </div>
                          <div className="analytics-bar">
                            <motion.span
                              initial={
                                prefersReducedMotion ? false : { width: 0 }
                              }
                              animate={{
                                width: `${Math.min(100, (item.count / maxTicketCount) * 100)}%`,
                              }}
                              transition={{
                                duration: prefersReducedMotion ? 0 : 0.62,
                                ease: motionEase.out,
                              }}
                            />
                          </div>
                          <small className="muted">
                            Capacity {item.capacity}
                          </small>
                        </motion.div>
                      ))}
                    </div>
                  ) : (
                    <div className="empty">
                      Ticket categories will appear here.
                    </div>
                  )}
                </motion.section>
              </div>
              <section className="panel analytics-recent">
                <div className="panel-title">
                  <h2>Recent activity</h2>
                  <Link href={`/events/${eventId}/participants`}>
                    View participants →
                  </Link>
                </div>
                {data.recent.length ? (
                  <div className="list-simple">
                    {data.recent.map((row, index) => (
                      <div key={`${row.createdAt}-${index}`}>
                        <strong>{row.fullName}</strong>
                        <span>
                          {row.ticket.name} ·{" "}
                          {new Intl.DateTimeFormat("en", {
                            dateStyle: "medium",
                            timeStyle: "short",
                            timeZone: data.event.timeZone,
                          }).format(new Date(row.createdAt))}
                        </span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="empty">
                    Recent registrations will appear here.
                  </div>
                )}
              </section>
            </>
          )
        )}
      </main>
    </div>
  );
}
