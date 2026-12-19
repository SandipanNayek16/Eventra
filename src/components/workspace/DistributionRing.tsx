"use client";

import { useState } from "react";
import { useCreativeMotion } from "@/components/CreativeEffects";
import { useWorkspacePreferences } from "./preferences";

const colors = ["#c4ff70", "#81c9ef", "#c8a2ff", "#ffae81", "#779581", "#f2d17b"];

export default function DistributionRing({ items, label }: {
  items: Array<{ label: string; value: number }>; label: string;
}) {
  const [active, setActive] = useState<string | null>(null);
  const creativeMotion = useCreativeMotion();
  const preferences = useWorkspacePreferences();
  const enabled = creativeMotion && preferences.motion === "full";
  const total = items.reduce((sum, item) => sum + Math.max(0, item.value), 0);
  const segments = items.map((item, index) => {
    const start = total ? items.slice(0, index).reduce((sum, entry) => sum + Math.max(0, entry.value), 0) / total * 100 : 0;
    const length = total ? Math.max(0, item.value) / total * 100 : 0;
    return { ...item, start, length, color: colors[index % colors.length] };
  });
  return <figure className="ws-distribution">
    <div className="ws-distribution-ring" aria-hidden="true">
      <svg viewBox="0 0 100 100">
        <circle cx="50" cy="50" r="42" fill="none" stroke="var(--ws-line, #555)" strokeWidth="12" />
        {segments.filter((segment) => segment.length > 0).map((segment) =>
          <circle key={segment.label} cx="50" cy="50" r="42" fill="none"
            stroke={segment.color} strokeWidth="12" pathLength="100"
            transform="rotate(-90 50 50)" strokeDasharray={`${segment.length} ${100 - segment.length}`}
            strokeDashoffset={-segment.start}
            opacity={active && active !== segment.label ? .4 : 1}
            style={{ transition: enabled ? "stroke-dasharray 350ms ease, stroke-dashoffset 350ms ease, opacity 200ms ease" : undefined }} />)}
      </svg>
      <span>{total.toLocaleString()}</span>
    </div>
    <figcaption>{label}</figcaption>
    <ul>{segments.map((item) => <li key={item.label}
      onPointerEnter={() => setActive(item.label)} onPointerLeave={() => setActive(null)}>
      <i style={{ background: item.color }} />{item.label}<b>{item.value.toLocaleString()}</b>
    </li>)}</ul>
  </figure>;
}
