"use client";
import { useEffect, useId, useRef, useState } from "react";
import WorkspaceIllustration from "./WorkspaceIllustration";
import { chartPath } from "@/lib/chart-path";

type Trend = { trend: Array<{ date: string; count: number }>; total: number; interval: string; truncated: boolean };
const formatDay = (value: string) => new Intl.DateTimeFormat("en", { month: "short", day: "numeric", timeZone: "UTC" }).format(new Date(value + "T00:00:00Z"));

export default function RegistrationChart({ initial }: { initial?: Trend }) {
  const fillId = useId();
  const ribbonId = useId();
  const [days, setDays] = useState("30");
  const [interval, setInterval] = useState<"day" | "week" | "month">("day");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [data, setData] = useState<Trend | undefined>(initial);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(!initial);
  const [retry, setRetry] = useState(0);
  const [style, setStyle] = useState<"area" | "line">("area");
  const [point, setPoint] = useState<number | null>(null);
  const initialKey = useRef(initial ? "30:day::" : "");
  useEffect(() => {
    const key = [days, interval, days === "custom" ? from : "", days === "custom" ? to : ""].join(":");
    if (key === initialKey.current && !retry) return;
    initialKey.current = "";
    if (days === "custom" && (!from || !to)) return;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      setLoading(true);
      const params = new URLSearchParams({ days, interval });
      if (days === "custom") { params.set("from", from); params.set("to", to); }
      void fetch(`/api/workspace/analytics?${params}`, { signal: controller.signal })
        .then(async (response) => {
          const result = await response.json();
          if (!response.ok) throw new Error(result.error ?? "Registration history unavailable.");
          return result as Trend;
        })
        .then((result) => { setData(result); setError(""); setPoint(null); })
        .catch((reason: Error) => { if (!controller.signal.aborted) setError(reason.message); })
        .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    }, 100);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [days, interval, from, to, retry]);
  const trend = data?.trend ?? [];
  const max = Math.max(1, ...trend.map((p) => p.count));
  const tickCount = Math.min(4, max);
  const x = (i: number) => 48 + (i / Math.max(1, trend.length - 1)) * 626;
  const y = (count: number) => 174 - (count / max) * 148;
  const line = chartPath(trend.map((p, i) => ({ x: x(i), y: y(p.count) })));
  const active = point === null ? null : trend[point];
  return <section className="dash-panel dash-chart ws-trend">
    <div className="dash-panel-head">
      <div><p className="dash-kicker">REGISTRATION ACTIVITY · UTC</p><h2>Registration trend</h2>
        <p className="ws-chart-total">{(data?.total ?? 0).toLocaleString()} <small>registrations in period</small></p></div>
      <div className="dash-segment" aria-label="Date range">
        {["7", "30", "90", "all", "custom"].map((range) => <button key={range} aria-pressed={days === range}
          className={days === range ? "is-active" : ""} onClick={() => setDays(range)}>
          {range === "all" ? "All time" : range === "custom" ? "Custom" : `${range}D`}
        </button>)}
      </div>
    </div>
    <div className="ws-filters ws-chart-controls">
      <label>Group by <select disabled={days === "all"} value={days === "all" ? "month" : interval}
        onChange={(e) => setInterval(e.target.value as typeof interval)}>
        <option value="day">Day</option><option value="week">Week</option><option value="month">Month</option>
      </select></label>
      <button aria-pressed={style === "area"} onClick={() => setStyle("area")}>Area</button>
      <button aria-pressed={style === "line"} onClick={() => setStyle("line")}>Line</button>
      {days === "custom" && <><label>From <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></label>
        <label>To <input type="date" value={to} onChange={(e) => setTo(e.target.value)} /></label></>}
    </div>
    {error ? <p role="alert">{error} <button onClick={() => setRetry(retry + 1)}>Retry</button></p>
      : loading ? <p role="status">Loading registration history…</p>
      : !data?.total ? <div className="ws-empty ws-chart-empty"><WorkspaceIllustration kind="chart" /><p>No registrations in this period. Try another range or publish an event.</p></div>
      : <>
        <div className="ws-plot">
          <svg viewBox="0 0 700 210" role="img" aria-label="Registration trend chart"
            onPointerMove={(e) => {
              const rect = e.currentTarget.getBoundingClientRect();
              const position = ((e.clientX - rect.left) / rect.width) * 700;
              setPoint(Math.max(0, Math.min(trend.length - 1, Math.round(((position - 48) / 626) * (trend.length - 1)))));
            }} onPointerLeave={() => setPoint(null)}>
            <defs><linearGradient id={fillId} x1="0" y1="0" x2="0" y2="1">
              <stop stopColor="var(--ws-accent)" stopOpacity=".32" /><stop offset="1" stopColor="var(--ws-accent)" stopOpacity=".02" />
            </linearGradient><linearGradient id={ribbonId}>
              <stop stopColor="#779581" /><stop offset="1" stopColor="var(--ws-accent)" />
            </linearGradient></defs>
            {Array.from({ length: tickCount + 1 }, (_, index) => Math.round(index * max / tickCount) / max).map((fraction) => <g key={fraction}>
              <line x1="48" x2="674" y1={y(max * fraction)} y2={y(max * fraction)} stroke="var(--ws-line)" strokeDasharray="4 4" />
              <text x="40" y={y(max * fraction) + 4} textAnchor="end">{Math.round(max * fraction)}</text>
            </g>)}
            {style === "area" && trend.length > 0 && <path d={`${line} L ${x(trend.length - 1)} 174 L 48 174 Z`} fill={`url(#${fillId})`} />}
            <path key={`${days}:${interval}:${from}:${to}`} d={line} pathLength="1" className="ws-chart-line" fill="none" stroke="var(--ws-accent)" strokeWidth="3" />
            <g aria-hidden="true">
              {trend.map((entry, i) => {
                const width = 626 / Math.max(1, trend.length);
                return <rect key={entry.date} x={48 + i * width} y="181" width={Math.max(.2, width - 1)} height="4"
                  rx="1" fill={`url(#${ribbonId})`} opacity={.15 + .85 * entry.count / max} />;
              })}
            </g>
            {[...new Set([0, Math.round((trend.length - 1) / 3), Math.round((trend.length - 1) * 2 / 3), trend.length - 1])].map((i) =>
              <text key={i} x={x(i)} y="200" textAnchor={i === 0 ? "start" : i === trend.length - 1 ? "end" : "middle"}>{formatDay(trend[i].date)}</text>)}
            {active && point !== null && <g><line x1={x(point)} x2={x(point)} y1="20" y2="174" stroke="var(--ws-accent)" strokeDasharray="3 3" />
              <circle cx={x(point)} cy={y(active.count)} r="5" fill="var(--ws-accent)" /></g>}
          </svg>
          <label className="ws-chart-slider">Explore data points
            <input type="range" min="0" max={Math.max(0, trend.length - 1)} value={point ?? 0}
              onFocus={() => setPoint(0)} onChange={(e) => setPoint(Number(e.target.value))}
              aria-valuetext={active ? `${formatDay(active.date)}: ${active.count} registrations` : undefined} />
          </label>
          {active && point !== null && <output className="ws-chart-tooltip ws-ribbon-tooltip"
            style={{ left: `${Math.min(85, Math.max(15, x(point) / 7))}%` }}>
            {formatDay(active.date)} · {active.count} registrations
          </output>}
        </div>
        {data.truncated && <p>Display limited to 1,200 periods. Narrow the range for more detail.</p>}
      </>}
    {!!trend.length && <details><summary>View chart data</summary><table>
      <caption>Registrations by {data?.interval}, UTC</caption>
      <thead><tr><th>Date</th><th>Registrations</th></tr></thead>
      <tbody>{trend.map((p) => <tr key={p.date}><td>{p.date}</td><td>{p.count}</td></tr>)}</tbody>
    </table></details>}
  </section>;
}
