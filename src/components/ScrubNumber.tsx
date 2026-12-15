"use client";

import { useRef, useState } from "react";

export default function ScrubNumber({ id, value, min, max, onChange }: {
  id: string;
  value: number | undefined;
  min?: number;
  max?: number;
  onChange: (value: number | undefined) => void;
}) {
  const drag = useRef<{ x: number; start: number; next: number; moved: boolean } | null>(null);
  const [draft, setDraft] = useState<number | null>(null);
  const clamp = (n: number) => Math.min(max ?? Infinity, Math.max(min ?? -Infinity, n));
  return <span className="scrub-number">
    <input id={id} className="builder-control" type="number" min={min} max={max}
      value={draft ?? value ?? ""} onChange={(event) => {
        const next = event.target.value;
        onChange(next === "" ? undefined : Number(next));
      }} />
    <span className="scrub-handle" aria-hidden="true" title="Drag horizontally to adjust"
      onPointerDown={(event) => {
        if (event.button !== 0 || event.pointerType !== "mouse") return;
        event.preventDefault();
        const start = value ?? clamp(0);
        drag.current = { x: event.clientX, start, next: start, moved: false };
        event.currentTarget.setPointerCapture(event.pointerId);
      }}
      onPointerMove={(event) => {
        const state = drag.current;
        if (!state) return;
        const delta = Math.trunc((event.clientX - state.x) / 4);
        if (!delta && !state.moved) return;
        state.moved = true;
        state.next = clamp(state.start + delta);
        setDraft(state.next);
      }}
      onPointerUp={() => {
        const state = drag.current;
        drag.current = null;
        setDraft(null);
        if (state?.moved) onChange(state.next);
      }}
      onLostPointerCapture={() => { drag.current = null; setDraft(null); }}>
      ↔
    </span>
  </span>;
}
