"use client";
import { useEffect, useId, useState, type PointerEvent } from "react";
import WorkspaceIllustration from "./WorkspaceIllustration";
import { chartPath } from "@/lib/chart-path";
import { motion } from "motion/react";
import { ChartCrosshair, chartPointerX, useChartCursor } from "@/components/ChartCursor";
import { useCreativeMotion } from "@/components/CreativeEffects";
import { useWorkspacePreferences } from "./preferences";

type Trend = { trend: Array<{ date: string; count: number }>; total: number; interval: string; truncated: boolean };
const formatDay = (value: string) => new Intl.DateTimeFormat("en", { month: "short", day: "numeric", timeZone: "UTC" }).format(new Date(value + "T00:00:00Z"));

export default function RegistrationChart({ initial }: { initial?: Trend }) {
  const fillId = useId();
  const ribbonId = useId();
  const [days, setDays] = useState("30");
  const [interval, setInterval] = useState<"day" | "week" | "month">("day");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [committed, setCommitted] = useState<{ key: string; data: Trend } | undefined>(
    initial ? { key: "30:day::", data: initial } : undefined,
  );
  const [failure, setFailure] = useState<{ key: string; message: string } | null>(null);
  const [retry, setRetry] = useState(0);
  const [style, setStyle] = useState<"area" | "line">("area");
  const [point, setPoint] = useState<number | null>(null);
  const start = days === "custom" ? from : "";
  const end = days === "custom" ? to : "";
  const key = [days, interval, start, end].join(":");
  const defaultSnapshot = Boolean(initial && key === "30:day::");
  const committedKey = committed?.key;
  const data = defaultSnapshot || (initial && committed?.key === "30:day::") ? initial : committed?.data;
  const error = failure?.key === key ? failure.message : "";
  const loading = !defaultSnapshot && committed?.key !== key && !error &&
    (days !== "custom" || Boolean(start && end));
  useEffect(() => {
    if (defaultSnapshot || committedKey === key || (days === "custom" && (!start || !end))) return;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      const params = new URLSearchParams({ days, interval });
      if (days === "custom") { params.set("from", start); params.set("to", end); }
      void fetch(`/api/workspace/analytics?${params}`, { signal: controller.signal, cache: "no-store" })
        .then(async (response) => {
          const result = await response.json();
          if (!response.ok) throw new Error(result.error ?? "Registration history unavailable.");
          return result as Trend;
        })
        .then((result) => {
          if (controller.signal.aborted) return;
          setCommitted({ key, data: result });
          setFailure(null);
          setPoint(null);
        })
        .catch((reason: Error) => {
          if (!controller.signal.aborted) setFailure({ key, message: reason.message });
        });
    }, 100);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [days, interval, start, end, key, defaultSnapshot, committedKey, retry]);
  const trend = data?.trend ?? [];
  const max = Math.max(1, ...trend.map((p) => p.count));
  const tickCount = Math.min(4, max);
  const x = (i: number) => 48 + (i / Math.max(1, trend.length - 1)) * 626;
  const y = (count: number) => 174 - (count / max) * 148;
  const line = chartPath(trend.map((p, i) => ({ x: x(i), y: y(p.count) })));
  const active = point === null ? null : trend[point];
  const motionAllowed = useCreativeMotion();
  const preferences = useWorkspacePreferences();
  const cursor = useChartCursor(point === null ? 48 : x(point), active ? y(active.count) : 174,
    Boolean(active), !motionAllowed || preferences.motion !== "full", 700);
  function selectPoint(event: PointerEvent<SVGSVGElement>) {
    const position = chartPointerX(event.currentTarget, event.clientX, event.clientY);
    if (position === null || !trend.length) return;
    setPoint(Math.max(0, Math.min(trend.length - 1, Math.round(((position - 48) / 626) * (trend.length - 1)))));
  }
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
    {error && <p role="alert">{error} <button onClick={() => { setFailure(null); setRetry(retry + 1); }}>Retry</button></p>}
    {loading && <p role="status">{data ? "Updating registration history. Previous results remain visible." : "Loading registration history…"}</p>}
    {!data ? null : !data.total ? <div className="ws-empty ws-chart-empty"><WorkspaceIllustration kind="chart" /><p>No registrations in this period. Try another range or publish an event.</p></div>
      : <>
        <div className="ws-plot" aria-busy={Boolean(loading)}>
          <svg viewBox="0 0 700 210" role="img" aria-label="Registration trend chart"
            onPointerMove={selectPoint} onPointerDown={selectPoint} onPointerLeave={() => setPoint(null)}>
            <defs><linearGradient id={fillId} x1="0" y1="0" x2="0" y2="1">
              <stop stopColor="var(--ws-accent)" stopOpacity=".32" /><stop offset="1" stopColor="var(--ws-accent)" stopOpacity=".02" />
            </linearGradient><linearGradient id={ribbonId}>
              <stop stopColor="#779581" /><stop offset="1" stopColor="var(--ws-accent)" />
            </linearGradient></defs>
            {Array.from({ length: tickCount + 1 }, (_, index) => Math.round(index * max / tickCount) / max).map((fraction) => <g key={fraction}>
              <line x1="48" x2="674" y1={y(max * fraction)} y2={y(max * fraction)} stroke="var(--ws-line)" strokeDasharray="4 4" />
              <text x="40" y={y(max * fraction) + 4} textAnchor="end">{Math.round(max * fraction)}</text>
            </g>)}
            <g key={`${style}:${data.interval}:${trend.map((entry) => `${entry.date}=${entry.count}`).join(",")}`} className="ws-chart-series">
              {style === "area" && trend.length > 0 && <path d={`${line} L ${x(trend.length - 1)} 174 L 48 174 Z`} fill={`url(#${fillId})`} />}
              <path d={line} pathLength="1" className="ws-chart-line" fill="none" stroke="var(--ws-accent)" strokeWidth="3" />
            </g>
            <g aria-hidden="true">
              {trend.map((entry, i) => {
                const width = 626 / Math.max(1, trend.length);
                return <rect key={entry.date} x={48 + i * width} y="181" width={Math.max(.2, width - 1)} height="4"
                  rx="1" fill={`url(#${ribbonId})`} opacity={.15 + .85 * entry.count / max} />;
              })}
            </g>
            {[...new Set([0, Math.round((trend.length - 1) / 3), Math.round((trend.length - 1) * 2 / 3), trend.length - 1])].map((i) =>
              <text key={i} x={x(i)} y="200" textAnchor={i === 0 ? "start" : i === trend.length - 1 ? "end" : "middle"}>{formatDay(trend[i].date)}</text>)}
            {active && point !== null && <ChartCrosshair cursor={cursor} top={20} bottom={174} />}
          </svg>
          <label className="ws-chart-slider">Explore data points
            <input type="range" min="0" max={Math.max(0, trend.length - 1)} value={point ?? 0}
              onFocus={() => setPoint(0)} onChange={(e) => setPoint(Number(e.target.value))}
              aria-valuetext={active ? `${formatDay(active.date)}: ${active.count} registrations` : undefined} />
          </label>
          {active && point !== null && <motion.output className="ws-chart-tooltip ws-ribbon-tooltip"
            style={{ left: cursor.tooltipLeft }}>
            {formatDay(active.date)} · {active.count} registrations
          </motion.output>}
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
