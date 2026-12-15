"use client";

import { useEffect } from "react";
import { pageAllowsMotion } from "@/lib/creative-motion";

// Pointer lighting adapted from React Bits Spotlight Card. The visual layer is
// opt-in so existing controls retain their own positioning and hit areas.
export default function SurfaceLight() {
  useEffect(() => {
    const fine = matchMedia("(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)");
    let active: HTMLElement | null = null;
    let frame = 0;
    let x = 0;
    let y = 0;
    function clear() {
      if (frame) cancelAnimationFrame(frame);
      frame = 0;
      active?.removeAttribute("data-light-active");
      active = null;
    }
    function move(event: PointerEvent) {
      if (!fine.matches || !pageAllowsMotion() || event.pointerType !== "mouse") { clear(); return; }
      const target = event.target instanceof Element
        ? event.target.closest<HTMLElement>("[data-surface-light]") : null;
      if (!target || target.closest('[data-motion="reduced"]') ||
          document.documentElement.dataset.graphics === "reduced") { clear(); return; }
      if (active !== target) {
        clear();
        active = target;
        active.setAttribute("data-light-active", "");
      }
      x = event.clientX;
      y = event.clientY;
      if (!frame) frame = requestAnimationFrame(() => {
        frame = 0;
        if (!active) return;
        const bounds = active.getBoundingClientRect();
        active.style.setProperty("--light-x", `${x - bounds.left}px`);
        active.style.setProperty("--light-y", `${y - bounds.top}px`);
      });
    }
    function leave(event: PointerEvent) {
      if (active && !(event.relatedTarget instanceof Node && active.contains(event.relatedTarget))) clear();
    }
    document.addEventListener("pointermove", move, { passive: true });
    document.addEventListener("pointerout", leave, { passive: true });
    document.documentElement.dataset.surfaceLightReady = "true";
    window.addEventListener("blur", clear);
    fine.addEventListener("change", clear);
    window.addEventListener("eventra:graphics", clear);
    window.addEventListener("eventra-workspace-preference", clear);
    return () => {
      clear();
      delete document.documentElement.dataset.surfaceLightReady;
      document.removeEventListener("pointermove", move);
      document.removeEventListener("pointerout", leave);
      window.removeEventListener("blur", clear);
      fine.removeEventListener("change", clear);
      window.removeEventListener("eventra:graphics", clear);
      window.removeEventListener("eventra-workspace-preference", clear);
    };
  }, []);
  return null;
}
