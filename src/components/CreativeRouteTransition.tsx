"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef, type CSSProperties } from "react";
import type { ReactNode } from "react";

type TransitionStyle = "liquid" | "panels" | "portal" | "editorial" | "pixel" | "event" | "dashboard";

let lastClientPath: string | null = null;

function transitionFor(pathname: string): TransitionStyle {
  if (pathname === "/login" || pathname === "/signup") return "liquid";
  if (pathname.startsWith("/event/")) return "pixel";
  if (pathname.startsWith("/confirmation/")) return "event";
  if (pathname === "/events/new" || pathname.endsWith("/preview")) return "portal";
  if (pathname.endsWith("/analytics") || pathname.endsWith("/participants")) return "editorial";
  if (pathname === "/dashboard" || pathname.startsWith("/organization/")) return "dashboard";
  return "panels";
}

function createPixelTiles() {
  return Array.from({ length: 88 }, (_, index) => (
    <span key={index} style={{ "--tile-index": index } as CSSProperties} data-pixel-tile />
  ));
}

export default function CreativeRouteTransition({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const layer = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const previousPath = lastClientPath;
    lastClientPath = pathname;
    const overlay = layer.current;
    if (
      !overlay ||
      !previousPath ||
      previousPath === pathname ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
      typeof Element.prototype.animate !== "function"
    ) return;

    const style = transitionFor(pathname);
    const surface = overlay.querySelector<HTMLElement>(`[data-transition-layer="${style}"]`);
    if (!surface) return;

    const animations: Animation[] = [];
    const animate = (element: Element | null, frames: Keyframe[], options: KeyframeAnimationOptions) => {
      if (element instanceof HTMLElement || element instanceof SVGElement) {
        animations.push(element.animate(frames, { fill: "both", ...options }));
      }
    };

    overlay.dataset.transitionStyle = style;
    overlay.classList.add("is-live");

    if (style === "panels" || style === "dashboard") {
      surface.querySelectorAll<HTMLElement>("[data-transition-panel]").forEach((panel, index) => {
        const direction = index % 2 === 0 ? -1 : 1;
        animate(panel, [
          { transform: "translate3d(0, 0, 0)" },
          { transform: `translate3d(0, ${direction * 106}%, 0)` },
        ], { duration: style === "dashboard" ? 360 : 500, delay: index * (style === "dashboard" ? 22 : 42), easing: "cubic-bezier(.74, 0, .24, 1)" });
      });
      const mark = surface.querySelector<HTMLElement>("[data-transition-mark]");
      if (mark) animate(mark, [{ opacity: 1, transform: "translateY(0)" }, { opacity: 0, transform: "translateY(-12px)" }], { duration: 280, easing: "ease-out" });
    } else if (style === "liquid") {
      animate(surface, [
        { clipPath: "ellipse(150% 150% at 50% 0%)", transform: "scaleY(1)" },
        { clipPath: "ellipse(150% 0% at 50% 0%)", transform: "scaleY(.94)" },
      ], { duration: 640, easing: "cubic-bezier(.68, 0, .22, 1)" });
    } else if (style === "portal") {
      animate(surface, [
        { clipPath: "circle(150% at 50% 50%)", transform: "scale(1)" },
        { clipPath: "circle(0% at 50% 50%)", transform: "scale(.94)" },
      ], { duration: 560, easing: "cubic-bezier(.76, 0, .24, 1)" });
    } else if (style === "editorial") {
      animate(surface, [
        { transform: "translate3d(0, 0, 0)" },
        { transform: "translate3d(-102%, 0, 0)" },
      ], { duration: 470, easing: "cubic-bezier(.76, 0, .24, 1)" });
    } else if (style === "pixel") {
      surface.querySelectorAll<HTMLElement>("[data-pixel-tile]").forEach((tile, index) => {
        const stagger = ((index * 37) % 19) * 12;
        animate(tile, [{ opacity: 1, transform: "scale(1)" }, { opacity: 0, transform: "scale(.22)" }], {
          duration: 250,
          delay: stagger,
          easing: "steps(3, end)",
        });
      });
    } else if (style === "event") {
      const eventImage = document.querySelector<HTMLElement>("[data-event-transition-image]");
      const image = eventImage?.querySelector("img");
      const backgroundImage = eventImage ? getComputedStyle(eventImage).backgroundImage : "none";
      if (backgroundImage !== "none") surface.style.backgroundImage = backgroundImage;
      else if (image instanceof HTMLImageElement) surface.style.backgroundImage = `url("${image.currentSrc || image.src}")`;
      animate(surface, [
        { clipPath: "inset(0 0 0 0 round 0px)", transform: "scale(1)" },
        { clipPath: "inset(0 0 100% 0 round 0 0 48% 48%)", transform: "scale(1.06)" },
      ], { duration: 590, easing: "cubic-bezier(.68, 0, .22, 1)" });
    }

    void Promise.all(animations.map((animation) => animation.finished.catch(() => undefined))).then(() => {
      if (layer.current === overlay) overlay.classList.remove("is-live");
    });

    return () => {
      animations.forEach((animation) => animation.cancel());
      overlay.classList.remove("is-live");
    };
  }, [pathname]);

  const style = transitionFor(pathname);
  return (
    <div className="route-transition" data-route-kind={style}>
      {children}
      <div ref={layer} className="route-curtain" aria-hidden="true">
        <div className="route-layer route-layer-panels" data-transition-layer="panels">
          {Array.from({ length: 6 }, (_, index) => <span data-transition-panel key={index} />)}
          <span className="route-curtain-mark" data-transition-mark>EVENTRA<span>.</span></span>
        </div>
        <div className="route-layer route-layer-dashboard" data-transition-layer="dashboard">
          {Array.from({ length: 5 }, (_, index) => <span data-transition-panel key={index} />)}
          <span className="route-dashboard-mark" data-transition-mark>YOUR NEXT MOMENT</span>
        </div>
        <div className="route-layer route-layer-liquid" data-transition-layer="liquid"><span /></div>
        <div className="route-layer route-layer-portal" data-transition-layer="portal"><span>EVENTRA / OPENING</span></div>
        <div className="route-layer route-layer-editorial" data-transition-layer="editorial"><span>THE STORY CONTINUES</span></div>
        <div className="route-layer route-layer-pixel" data-transition-layer="pixel">{createPixelTiles()}</div>
        <div className="route-layer route-layer-event" data-transition-layer="event"><span>YOU’RE HERE</span></div>
      </div>
    </div>
  );
}
