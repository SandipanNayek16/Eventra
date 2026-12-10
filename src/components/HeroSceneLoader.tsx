"use client";

import { Suspense, lazy, useEffect, useRef, useState } from "react";
import HeroSceneBoundary from "@/components/HeroSceneBoundary";

const HeroScene = lazy(() => import("@/components/HeroScene"));

export default function HeroSceneLoader() {
  const host = useRef<HTMLDivElement>(null);
  const [enabled, setEnabled] = useState(false);
  const [active, setActive] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(true);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const report = (state: "loading" | "ready" | "fallback") => {
      document.documentElement.dataset.eventraHeroSceneState = state;
      window.dispatchEvent(new Event("eventra:hero-scene"));
    };
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const mobile = window.matchMedia("(max-width: 680px)");
    const coarsePointer = window.matchMedia("(pointer: coarse)");
    const constrainedDevice =
      (navigator.hardwareConcurrency > 0 && navigator.hardwareConcurrency <= 4) ||
      ((navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 8) <= 4;
    let observer: IntersectionObserver | undefined;
    const node = host.current;
    const syncFallbackMorph = () => {
      if (!node) return;
      const hero = node.closest<HTMLElement>(".hero");
      if (!hero || motion.matches) {
        node.style.setProperty("--portal-progress", "0");
        node.style.setProperty("--portal-remaining", "0.55");
        return;
      }
      const bounds = hero.getBoundingClientRect();
      const progress = Math.min(1, Math.max(0, -bounds.top / Math.max(1, bounds.height * 0.36)));
      node.style.setProperty("--portal-progress", progress.toFixed(3));
      node.style.setProperty("--portal-remaining", (0.55 * (1 - progress)).toFixed(3));
    };
    const updateMode = () => {
      syncFallbackMorph();
      setReducedMotion(motion.matches);
      if (motion.matches || mobile.matches || coarsePointer.matches || constrainedDevice || !node) {
        observer?.disconnect();
        observer = undefined;
        setActive(false);
        setEnabled(false);
        setReady(false);
        report("fallback");
        return;
      }
      report("loading");
      if (!observer && "IntersectionObserver" in window) {
        observer = new IntersectionObserver(
          ([entry]) => {
            setActive(entry.isIntersecting);
            if (entry.isIntersecting) setEnabled(true);
          },
          { rootMargin: "140px 0px" },
        );
        observer.observe(node);
      } else if (!("IntersectionObserver" in window)) {
        setActive(true);
        setEnabled(true);
      }
    };
    updateMode();
    syncFallbackMorph();
    window.addEventListener("scroll", syncFallbackMorph, { passive: true });
    window.addEventListener("resize", syncFallbackMorph, { passive: true });
    motion.addEventListener("change", updateMode);
    mobile.addEventListener("change", updateMode);
    coarsePointer.addEventListener("change", updateMode);
    return () => {
      observer?.disconnect();
      window.removeEventListener("scroll", syncFallbackMorph);
      window.removeEventListener("resize", syncFallbackMorph);
      motion.removeEventListener("change", updateMode);
      mobile.removeEventListener("change", updateMode);
      coarsePointer.removeEventListener("change", updateMode);
    };
  }, []);

  const markReady = () => {
    setReady(true);
    document.documentElement.dataset.eventraHeroSceneState = "ready";
    window.dispatchEvent(new Event("eventra:hero-scene"));
  };

  const markFailed = () => {
    setReady(false);
    setFailed(true);
    document.documentElement.dataset.eventraHeroSceneState = "fallback";
    window.dispatchEvent(new Event("eventra:hero-scene"));
  };

  return (
    <div
      ref={host}
      className={`hero-scene ${ready && !failed ? "hero-scene-ready" : ""}`}
      data-scene-active={active ? "true" : "false"}
      data-scene-ready={ready ? "true" : "false"}
      data-cursor="explore"
      aria-hidden="true"
    >
      <div className="hero-object-fallback" />
      <span className="hero-orb-ticket" />
      {enabled && !failed && (
        <HeroSceneBoundary onFailure={markFailed}>
          <Suspense fallback={null}>
            <HeroScene
              active={active}
              reducedMotion={reducedMotion}
              onReady={markReady}
              onFailure={markFailed}
            />
          </Suspense>
        </HeroSceneBoundary>
      )}
    </div>
  );
}
