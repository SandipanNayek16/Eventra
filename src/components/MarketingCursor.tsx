"use client";

import { useRef, useEffect } from "react";
export default function MarketingCursor() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const cursor = ref.current,
      root = cursor?.closest(".marketing"),
      label = cursor?.querySelector(".marketing-cursor-ring");
    if (!cursor || !root || !label) return;
    const enabled = matchMedia(
      "(min-width:681px) and (pointer:fine) and (hover:hover) and (prefers-reduced-motion:no-preference)",
    );
    let x = 0,
      y = 0,
      tx = 0,
      ty = 0,
      last = 0,
      frame = 0,
      visible = false;
    const stop = () => {
      visible = false;
      root.classList.remove("has-custom-cursor");
      cursor.classList.remove("is-visible", "is-pressed");
      cancelAnimationFrame(frame);
      frame = 0;
    };
    const tick = (time: number) => {
      const k = 1 - Math.exp(-0.032 * Math.max(1, time - last));
      last = time;
      const speed = Math.hypot(tx - x, ty - y);
      x += (tx - x) * k;
      y += (ty - y) * k;
      const stretch = Math.min(0.15, speed / 500);
      cursor.style.transform = `translate3d(${x}px,${y}px,0) translate(-50%,-50%) scale(${1 + stretch},${1 - stretch})`;
      frame = speed > 0.1 ? requestAnimationFrame(tick) : 0;
    };
    const move = (e: PointerEvent) => {
      if (document.documentElement.dataset.graphics==="reduced" || !enabled.matches || e.pointerType !== "mouse") return;
      const target = e.target;
      if (
        !(target instanceof Element) ||
        !root.contains(target) ||
        target.closest(
          "input,textarea,select,[contenteditable],.brand-opening",
        ) ||
        window.getSelection()?.type === "Range"
      ) {
        if (visible) stop();
        return;
      }
      tx = e.clientX;
      ty = e.clientY;
      if (!visible) {
        visible = true;
        x = tx;
        y = ty;
        last = performance.now();
        root.classList.add("has-custom-cursor");
        cursor.classList.add("is-visible");
      }
      const mode =
        target.closest<HTMLElement>("[data-cursor]")?.dataset.cursor ||
        (target.closest("a,button") ? "open" : "idle");
      if (cursor.dataset.mode !== mode) {
        cursor.dataset.mode = mode;
        label.textContent =
          mode === "play" ? "PLAY" : mode === "view" ? "VIEW" : "";
      }
      if (!frame) frame = requestAnimationFrame(tick);
    };
    const press = () => cursor.classList.add("is-pressed");
    const release = () => cursor.classList.remove("is-pressed");
    const controller = new AbortController();
    const options = { signal: controller.signal };
    window.addEventListener("pointermove", move, options);
    window.addEventListener("keydown", stop, options);
    window.addEventListener("blur", stop, options);
    document.documentElement.addEventListener("pointerleave", stop, options);
    window.addEventListener("pointerdown", press, options);
    window.addEventListener("pointerup", release, options);
    window.addEventListener("eventra:graphics",stop,options);
    enabled.addEventListener("change", stop, options);
    return () => {
      controller.abort();
      stop();
    };
  }, []);
  return (
    <div ref={ref} className="marketing-cursor" aria-hidden="true">
      <span className="marketing-cursor-ring" />
      <span className="marketing-cursor-dot" />
    </div>
  );
}
