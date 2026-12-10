"use client";

import { useEffect } from "react";

export default function MarketingCursor() {
  useEffect(() => {
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)");
    const follower = document.querySelector<HTMLElement>("[data-marketing-cursor]");
    const label = follower?.querySelector<HTMLElement>("[data-cursor-label]");
    if (!follower || !label) return;

    let root: HTMLElement | null = null;
    let detachCurrent: (() => void) | undefined;
    const detach = () => {
      detachCurrent?.();
      detachCurrent = undefined;
      root?.classList.remove("has-custom-cursor");
      follower.classList.remove("is-visible", "is-pressed");
      root = null;
    };
    const refresh = () => {
      const nextRoot = document.querySelector<HTMLElement>(".marketing");
      if (nextRoot === root && detachCurrent) return;
      detach();
      if (!nextRoot || motion.matches || !finePointer.matches) return;
      root = nextRoot;

      const move = (event: PointerEvent) => {
        const target = event.target instanceof Element ? event.target : null;
        if (!target || target.closest("input, textarea, select, [contenteditable='true']")) {
          root?.classList.remove("has-custom-cursor");
          follower.classList.remove("is-visible");
          return;
        }
        root?.classList.add("has-custom-cursor");
        follower.classList.add("is-visible");
        follower.style.left = `${event.clientX}px`;
        follower.style.top = `${event.clientY}px`;
        const cursorTarget = target.closest<HTMLElement>("[data-cursor]");
        const linkTarget = target.closest("a, button");
        const mode = cursorTarget?.dataset.cursor ?? (linkTarget ? "open" : "");
        follower.dataset.mode = mode;
        label.textContent = mode === "view" ? "VIEW" : mode === "play" ? "PLAY" : mode === "drag" ? "DRAG" : mode === "explore" ? "EXPLORE" : mode === "open" ? "OPEN" : "";
      };
      const pointerDown = () => follower.classList.add("is-pressed");
      const pointerUp = () => follower.classList.remove("is-pressed");
      const leave = () => {
        root?.classList.remove("has-custom-cursor");
        follower.classList.remove("is-visible", "is-pressed");
      };
      nextRoot.addEventListener("pointermove", move, { passive: true });
      nextRoot.addEventListener("pointerdown", pointerDown, { passive: true });
      nextRoot.addEventListener("pointerup", pointerUp, { passive: true });
      nextRoot.addEventListener("pointerleave", leave);
      detachCurrent = () => {
        nextRoot.removeEventListener("pointermove", move);
        nextRoot.removeEventListener("pointerdown", pointerDown);
        nextRoot.removeEventListener("pointerup", pointerUp);
        nextRoot.removeEventListener("pointerleave", leave);
      };
    };

    const observer = new MutationObserver(refresh);
    observer.observe(document.body, { childList: true, subtree: true });
    motion.addEventListener("change", refresh);
    finePointer.addEventListener("change", refresh);
    refresh();
    return () => {
      observer.disconnect();
      motion.removeEventListener("change", refresh);
      finePointer.removeEventListener("change", refresh);
      detach();
    };
  }, []);

  return (
    <div className="marketing-cursor" data-marketing-cursor aria-hidden="true">
      <span className="marketing-cursor-ring"><span data-cursor-label /></span>
      <span className="marketing-cursor-dot" />
    </div>
  );
}
