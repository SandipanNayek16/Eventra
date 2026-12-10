"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import AppNav from "@/components/AppNav";
import MetricValue from "@/components/MetricValue";

type Range = "7d" | "30d" | "all" | "custom";
type Payload = {
  event: { id: string; name: string; timeZone: string };
  range: { preset: Range; from: string; to: string };
  total: number;
  trend: Array<{ date: string; count: number }>;
  granularity: "day" | "week";
  ticketDistribution: Array<{ id: string; name: string; count: number; sold: number; capacity: number }>;
  capacity: number;
  registrationsAllTime: number;
  remainingSeats: number;
  utilization: number;
  recent: Array<{ fullName: string; createdAt: string; ticket: { name: string } }>;
  truncated: boolean;
};

function TrendChart({ points, granularity }: { points: Payload["trend"]; granularity: Payload["granularity"] }) {
  const width = 960;
  const height = 250;
  const max = Math.max(1, ...points.map((point) => point.count));
  const coords = points.map((point, index) => ({
    x: points.length < 2 ? width / 2 : 24 + index * (width - 48) / (points.length - 1),
    y: height - 24 - point.count / max * (height - 48),
  }));
  const polyline = coords.map(({ x, y }) => `${x},${y}`).join(" ");
  const area = coords.length ? `M ${coords[0].x} ${height - 24} L ${coords.map(({ x, y }) => `${x} ${y}`).join(" L ")} L ${coords.at(-1)!.x} ${height - 24} Z` : "";
  return (
    <div className="analytics-chart-frame">
      <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label={`${granularity === "day" ? "Daily" : "Weekly"} registrations chart`}>
        <desc>Registrations in the selected date range, grouped by the event timezone.</desc>
        {[0, 1, 2, 3].map((row) => <line key={row} x1="24" x2={width - 24} y1={35 + row * 56} y2={35 + row * 56} className="analytics-grid-line" />)}
        {area && <path d={area} className="analytics-chart-area" />}
        {polyline && <polyline points={polyline} className="analytics-chart-line" />}
        {coords.map(({ x, y }, index) => <circle key={`${points[index].date}-${index}`} cx={x} cy={y} r="4" className="analytics-chart-point"><title>{points[index].date}: {points[index].count} registrations</title></circle>)}
      </svg>
      <div className="analytics-chart-axis"><span>{points[0]?.date ?? ""}</span><span>{points.at(-1)?.date ?? ""}</span></div>
    </div>
  );
}

export default function AnalyticsDashboard({ eventId }: { eventId: string }) {
  const router = useRouter();
  const [range, setRange] = useState<Range>("30d");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [data, setData] = useState<Payload | null>(null);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState("");
  const requestData = useCallback(async (requestedRange: Range, customFrom: string, customTo: string) => {
    const query = new URLSearchParams({ range: requestedRange });
    if (requestedRange === "custom") { query.set("from", customFrom); query.set("to", customTo); }
    const response = await fetch(`/api/events/${encodeURIComponent(eventId)}/analytics?${query}`);
    const result = await response.json();
    if (response.status === 401) { router.push("/login"); return null; }
    if (!response.ok) throw new Error(result.error ?? "Analytics are unavailable.");
    return result as Payload;
  }, [eventId, router]);
  const load = useCallback(async (requestedRange: Range, customFrom: string, customTo: string) => {
    try {
      const result = await requestData(requestedRange, customFrom, customTo);
      if (result) setData(result);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Analytics are unavailable.");
    } finally {
      setBusy(false);
    }
  }, [requestData]);
  useEffect(() => {
    let active = true;
    void requestData("30d", "", "").then((result) => {
      if (active && result) setData(result);
    }).catch((caught: unknown) => {
      if (active) setError(caught instanceof Error ? caught.message : "Analytics are unavailable.");
    }).finally(() => {
      if (active) setBusy(false);
    });
    return () => { active = false; };
  }, [requestData]);

  function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    void load(range, from, to);
  }
  const maxTicketCount = Math.max(1, ...(data?.ticketDistribution.map((item) => item.count) ?? []));

  return (
    <div className="app-shell">
      <AppNav name="Event analytics" />
      <main className="app-wrap analytics-page">
        <div className="page-head">
          <div><p className="eyebrow">EVENT PERFORMANCE / {data?.event.timeZone ?? "LOCAL TIME"}</p><h1>{data?.event.name ?? "Event analytics"}</h1><p>Registration patterns and seat utilization from real attendee records.</p></div>
          <Link className="button-secondary" href={`/events/${eventId}`}>Back to event</Link>
        </div>
        <form className="analytics-filter panel" onSubmit={submit}>
          <label className="field">Date range<select value={range} onChange={(event) => setRange(event.target.value as Range)}><option value="7d">Last 7 days</option><option value="30d">Last 30 days</option><option value="all">All time</option><option value="custom">Custom range</option></select></label>
          {range === "custom" && <><label className="field">From<input type="date" value={from} onChange={(event) => setFrom(event.target.value)} required /></label><label className="field">To<input type="date" value={to} onChange={(event) => setTo(event.target.value)} required /></label></>}
          <button className="button-primary" type="submit" disabled={busy || (range === "custom" && (!from || !to))}>{busy ? "Updating…" : "Apply range"}</button>
        </form>
        {error && <div className="error" role="alert">{error}</div>}
        {busy && !data ? <div className="panel empty" aria-busy="true">Loading event analytics…</div> : data && <>
          <section className="metric-grid analytics-metrics">
            <div className="metric-card"><span>IN SELECTED PERIOD</span><MetricValue value={data.total} label="registrations in selected period" /></div>
            <div className="metric-card"><span>ALL TIME</span><MetricValue value={data.registrationsAllTime} label="total registrations" /></div>
            <div className="metric-card"><span>SEATS REMAINING</span><MetricValue value={data.remainingSeats} label="seats remaining" /></div>
            <div className="metric-card"><span>CAPACITY USED</span><strong>{data.utilization}%</strong><div className="analytics-capacity"><span style={{ width: `${data.utilization}%` }} /></div></div>
          </section>
          <div className="grid-two analytics-content">
            <section className="panel analytics-trend"><div className="panel-title"><h2>{data.granularity === "day" ? "Daily" : "Weekly"} registrations</h2><span className="muted">{data.range.from} — {data.range.to}</span></div>
              {data.total ? <TrendChart points={data.trend} granularity={data.granularity} /> : <div className="empty">No registrations in this date range yet.</div>}
              <details className="analytics-data-table">
                <summary>View chart data</summary>
                <div className="table-scroll">
                  <table>
                    <caption className="sr-only">
                      {data.granularity === "day" ? "Daily" : "Weekly"} registrations in {data.event.timeZone}
                    </caption>
                    <thead><tr><th scope="col">Date</th><th scope="col">Registrations</th></tr></thead>
                    <tbody>
                      {data.trend.map((point) => (
                        <tr key={point.date}><th scope="row">{point.date}</th><td>{point.count}</td></tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </details>
              {data.truncated && <p className="help">The range contains more records than the chart limit; displayed totals are bounded to the latest 100,000 records.</p>}
            </section>
            <section className="panel"><div className="panel-title"><h2>Ticket mix</h2><span className="muted">{data.total} total in range</span></div>
              {data.ticketDistribution.length ? <div className="analytics-ticket-list">{data.ticketDistribution.map((item) => <div className="analytics-ticket-row" key={item.id}><div className="analytics-ticket-heading"><strong>{item.name}</strong><span>{item.count} / {item.sold} all-time sold</span></div><div className="analytics-bar"><span style={{ width: `${Math.min(100, item.count / maxTicketCount * 100)}%` }} /></div><small className="muted">Capacity {item.capacity}</small></div>)}</div> : <div className="empty">Ticket categories will appear here.</div>}
            </section>
          </div>
          <section className="panel analytics-recent"><div className="panel-title"><h2>Recent activity</h2><Link href={`/events/${eventId}/participants`}>View participants →</Link></div>
            {data.recent.length ? <div className="list-simple">{data.recent.map((row, index) => <div key={`${row.createdAt}-${index}`}><strong>{row.fullName}</strong><span>{row.ticket.name} · {new Intl.DateTimeFormat("en", { dateStyle: "medium", timeStyle: "short", timeZone: data.event.timeZone }).format(new Date(row.createdAt))}</span></div>)}</div> : <div className="empty">Recent registrations will appear here.</div>}
          </section>
        </>}
      </main>
    </div>
  );
}
