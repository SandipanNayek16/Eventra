"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import type { ReactNode } from "react";

function routeKind(pathname: string) {
  if (pathname === "/login" || pathname === "/signup") return "auth";
  if (pathname.startsWith("/event/") || pathname.startsWith("/confirmation/")) return "event";
  return "workspace";
}

export default function CreativeRouteTransition({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const layer = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const overlay = layer.current;
    if (!overlay || pathname === "/" || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const panels = Array.from(overlay.querySelectorAll<HTMLElement>("[data-route-panel]"));
    if (!panels.length || typeof Element.prototype.animate !== "function") return;
    let cancelled = false;
    const frame = window.requestAnimationFrame(() => {
      if (cancelled) return;
      overlay.classList.add("is-live");
      const horizontal = routeKind(pathname) === "workspace";
      const animations = panels.map((panel, index) => panel.animate(
        horizontal
          ? [{ transform: "translate3d(0, 0, 0)" }, { transform: "translate3d(0, -105%, 0)" }]
          : [{ transform: "translate3d(0, 0, 0) scaleY(1)" }, { transform: "translate3d(0, -105%, 0) scaleY(0.86)" }],
        {
          duration: horizontal ? 450 : 610,
          delay: index * (horizontal ? 34 : 52),
          easing: "cubic-bezier(.74, 0, .24, 1)",
          fill: "forwards",
        },
      ));
      void Promise.all(animations.map((animation) => animation.finished.catch(() => undefined))).then(() => {
        if (!cancelled) overlay.classList.remove("is-live");
      });
    });
    return () => {
      cancelled = true;
      window.cancelAnimationFrame(frame);
      panels.forEach((panel) => panel.getAnimations().forEach((animation) => animation.cancel()));
      overlay.classList.remove("is-live");
    };
  }, [pathname]);

  return (
    <div className="route-transition" data-route-kind={routeKind(pathname)}>
      {children}
      <div ref={layer} className="route-curtain" aria-hidden="true">
        {[0, 1, 2, 3].map((panel) => <span data-route-panel key={panel} />)}
        <span className="route-curtain-mark">E<span>.</span></span>
      </div>
    </div>
  );
}
