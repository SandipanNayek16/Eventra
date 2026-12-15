"use client";
import { useEffect, useRef } from "react";
import { useWorkspacePreferences } from "./preferences";

type Kind = "calendar" | "people" | "history" | "search" | "chart" | "error";
const marks: Record<Kind, string> = {
  calendar: "M35 29h46v32H35z M35 37h46 M44 25v8 M71 25v8 M45 46h9 M60 46h10",
  people: "M51 43a7 7 0 1 0 0-14 7 7 0 0 0 0 14z M37 59c1-10 7-14 14-14s13 4 14 14 M70 31a6 6 0 0 1 0 12 M69 47c7 0 11 5 12 12",
  history: "M38 31h40v29H38z M44 38h27 M44 45h20 M44 52h12",
  search: "M56 49a11 11 0 1 0 0-22 11 11 0 0 0 0 22z M64 46l13 13",
  chart: "M36 59h45 M40 53l12-11 10 5 16-19",
  error: "M58 27l21 32H37z M58 38v9 M58 52v2",
};

export default function WorkspaceIllustration({ kind }: { kind: Kind }) {
  const path = useRef<SVGPathElement>(null);
  const { motion } = useWorkspacePreferences();
  useEffect(() => {
    if (motion === "reduced" || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let cancelled = false;
    let stop: (() => void) | undefined;
    void import("animejs").then(({ animate, svg }) => {
      if (cancelled || !path.current) return;
      const animation = animate(svg.createDrawable(path.current), { draw: "0 1", duration: 550, ease: "outQuad" });
      stop = () => animation.cancel();
    }).catch(() => {});
    return () => { cancelled = true; stop?.(); };
  }, [kind, motion]);
  return <div className="ws-empty-art" aria-hidden="true"><svg viewBox="0 0 116 80" fill="none">
    <ellipse cx="58" cy="68" rx="42" ry="6" fill="var(--ws-accent)" opacity=".10" />
    <path d="M17 41c0-17 18-29 41-29s41 12 41 29-18 27-41 27S17 58 17 41z" stroke="var(--ws-line)" strokeDasharray="3 4" />
    <path d="M30 30l34-10 23 10-4 29-33 8-23-12z" fill="var(--ws-panel)" stroke="var(--ws-accent)" strokeOpacity=".38" />
    <path ref={path} d={marks[kind]} stroke="var(--ws-accent)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M16 20v8m-4-4h8 M99 49v6m-3-3h6" stroke="var(--ws-accent)" strokeOpacity=".7" />
  </svg></div>;
}
