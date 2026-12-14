"use client";
import { useEffect, useState } from "react";
export default function RegistrationChart() {
  const [days, setDays] = useState("30");
  const [interval, setInterval] = useState("day");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [retry, setRetry] = useState(0);
  const [total, setTotal] = useState(0);
  const [trend, setTrend] = useState<Array<{ date: string; count: number }>>(
    [],
  );
  const [truncated, setTruncated] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(() => setLoading(true), 0);
    const params = new URLSearchParams({ days, interval });
    if (from) params.set("from", from);
    if (to) params.set("to", to);
    void fetch(`/api/workspace/analytics?${params}`, {
      signal: controller.signal,
    })
      .then(async (response) => {
        if (!response.ok)
          throw new Error(
            (await response.json()).error ??
              "Registration history could not be loaded.",
          );
        return response.json();
      })
      .then((data) => {
        setTrend(data.trend);
        setTotal(data.total);
        setTruncated(data.truncated);
        setError("");
      })
      .catch((reason) => {
        if (!controller.signal.aborted) setError(reason.message);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [days, interval, from, to, retry]);
  const max = Math.max(1, ...trend.map((point) => point.count));
  const points = trend
    .map(
      (point, index) =>
        `${10 + (index / Math.max(1, trend.length - 1)) * 680},${180 - (point.count / max) * 160}`,
    )
    .join(" ");
  return (
    <section className="dash-panel dash-chart">
      <div className="dash-panel-head">
        <div>
          <p className="dash-kicker">REGISTRATION ACTIVITY · UTC</p>
          <h2>People are showing up.</h2>
        </div>
        <div className="dash-segment" aria-label="Date range">
          {["7", "30", "90", "all", "custom"].map((range) => (
            <button
              key={range}
              aria-pressed={days === range}
              className={days === range ? "is-active" : ""}
              onClick={() => {
                setDays(range);
              }}
            >
              {range === "all"
                ? "All time"
                : range === "custom"
                  ? "Custom"
                  : `${range}D`}
            </button>
          ))}
        </div>
      </div>
      <div className="ws-filters">
        <label>
          Group by{" "}
          <select
            disabled={days === "all"}
            value={days === "all" ? "month" : interval}
            onChange={(e) => setInterval(e.target.value)}
          >
            <option value="day">Day</option>
            <option value="week">Week</option>
            <option value="month">Month</option>
          </select>
        </label>
        {days === "custom" && (
          <>
            <label>
              From{" "}
              <input
                type="date"
                value={from}
                onChange={(e) => setFrom(e.target.value)}
              />
            </label>
            <label>
              To{" "}
              <input
                type="date"
                value={to}
                onChange={(e) => setTo(e.target.value)}
              />
            </label>
          </>
        )}
      </div>
      {error ? (
        <p role="alert">
          {error} <button onClick={() => setRetry(retry + 1)}>Retry</button>
        </p>
      ) : loading ? (
        <p role="status">Loading registration history…</p>
      ) : (
        <>
          <div className="dash-chart-art">
            <svg
              viewBox="0 0 700 200"
              role="img"
              aria-label={`${total} registrations in the selected period`}
            >
              <line
                x1="10"
                x2="690"
                y1="180"
                y2="180"
                stroke="var(--ws-line)"
              />
              <polyline
                pathLength="1"
                className="ws-chart-line"
                points={points}
                fill="none"
                stroke="var(--ws-accent)"
                strokeWidth="3"
              />
              {trend.length <= 100 &&
                trend.map((point, index) => (
                  <circle
                    key={point.date}
                    tabIndex={0}
                    aria-label={`${point.date}: ${point.count} registrations`}
                    cx={10 + (index / Math.max(1, trend.length - 1)) * 680}
                    cy={180 - (point.count / max) * 160}
                    r="4"
                    fill="var(--ws-accent)"
                  >
                    <title>
                      {point.date}: {point.count} registrations
                    </title>
                  </circle>
                ))}
            </svg>
            <div className="dash-chart-labels">
              <span>{trend[0]?.date}</span>
              <span>{trend.at(-1)?.date}</span>
            </div>
          </div>
          {truncated && (
            <p>
              Chart limited to the first 100,000 registrations and 1,200
              periods. Total: {total.toLocaleString()}. Use a narrower range for
              full detail.
            </p>
          )}
          <details>
            <summary>View chart data</summary>
            <table>
              <caption>
                Registrations by {days === "all" ? "month" : interval}, UTC ·{" "}
                {total.toLocaleString()} total
              </caption>
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Registrations</th>
                </tr>
              </thead>
              <tbody>
                {trend.map((point) => (
                  <tr key={point.date}>
                    <td>{point.date}</td>
                    <td>{point.count}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </details>
        </>
      )}
    </section>
  );
}
