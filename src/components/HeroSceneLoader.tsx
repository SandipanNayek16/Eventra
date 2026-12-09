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
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const mobile = window.matchMedia("(max-width: 680px)");
    let observer: IntersectionObserver | undefined;
    const node = host.current;
    const updateMode = () => {
      setReducedMotion(motion.matches);
      if (motion.matches || mobile.matches || !node) {
        observer?.disconnect();
        observer = undefined;
        setActive(false);
        setEnabled(false);
        setReady(false);
        return;
      }
      if (!observer && "IntersectionObserver" in window) {
        observer = new IntersectionObserver(
          ([entry]) => {
            setActive(entry.isIntersecting);
            if (entry.isIntersecting) setEnabled(true);
          },
          { rootMargin: "140px 0px" },
        );
        observer.observe(node);
      }
    };
    updateMode();
    motion.addEventListener("change", updateMode);
    mobile.addEventListener("change", updateMode);
    return () => {
      observer?.disconnect();
      motion.removeEventListener("change", updateMode);
      mobile.removeEventListener("change", updateMode);
    };
  }, []);

  return (
    <div
      ref={host}
      className={`hero-scene ${ready && !failed ? "hero-scene-ready" : ""}`}
      data-scene-active={active ? "true" : "false"}
      data-scene-ready={ready ? "true" : "false"}
      aria-hidden="true"
    >
      <div className="hero-object-fallback">
        <span className="hero-orb-ticket" />
      </div>
      {enabled && !failed && (
        <HeroSceneBoundary onFailure={() => setFailed(true)}>
          <Suspense fallback={null}>
            <HeroScene
              active={active}
              reducedMotion={reducedMotion}
              onReady={() => setReady(true)}
              onFailure={() => { setReady(false); setFailed(true); }}
            />
          </Suspense>
        </HeroSceneBoundary>
      )}
    </div>
  );
}
