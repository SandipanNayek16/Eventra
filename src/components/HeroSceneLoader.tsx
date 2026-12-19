"use client";

import { Suspense, lazy, useEffect, useRef, useState } from "react";
import { afterOpening, heroProgress } from "@/lib/marketing-clock";
import HeroSceneBoundary from "@/components/HeroSceneBoundary";
import { graphicsCapability } from "@/lib/graphics-capabilities";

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
    const constrainedDevice = (
      navigator as Navigator & { connection?: { saveData?: boolean } }
    ).connection?.saveData;
    let stageReady = false;
    let observer: IntersectionObserver | undefined;
    const node = host.current;
    const reduce = () =>
      motion.matches || document.documentElement.dataset.graphics === "reduced";
    const stages = node?.querySelectorAll<HTMLElement>("[data-fold]");
    const indicator = node
      ?.closest(".hero")
      ?.querySelector<HTMLElement>(".hero-scroll");
    let previous = "";
    const syncFallbackMorph = () => {
      if (!node) return;
      const progress = reduce() ? 0 : heroProgress();
      const value = progress.toFixed(3);
      if (previous === value) return;
      previous = value;
      indicator?.style.setProperty("--phase", value);
      if (
        node.dataset.sceneReady === "true" &&
        !reduce() &&
        !mobile.matches &&
        !coarsePointer.matches &&
        !failed
      )
        return;
      node.style.setProperty("--portal-progress", value);
      node.toggleAttribute("data-still", !!constrainedDevice || reduce());
      if (constrainedDevice || reduce()) return;
      stages?.forEach((stage, i) => {
        const amount = Math.max(0, 1 - Math.abs(progress * 8 - i - 1));
        if (
          (amount > 0 ||
            (mobile.matches &&
              progress > 0 &&
              Math.abs(progress * 8 - i - 1) < 2)) &&
          !stage.style.backgroundImage
        )
          stage.style.backgroundImage = "url(/art/fold-" + (i + 1) + ".webp)";
        stage.style.opacity = String(amount);
      });
    };
    const updateMode = () => {
      previous = "";
      syncFallbackMorph();
      setReducedMotion(reduce());
      if (
        reduce() ||
        mobile.matches ||
        coarsePointer.matches ||
        constrainedDevice ||
        !node
      ) {
        observer?.disconnect();
        observer = undefined;
        setActive(false);
        setEnabled(false);
        setReady(false);
        report("fallback");
        return;
      }
      if (failed) {
        report("fallback");
        return;
      }
      if (node.dataset.sceneReady !== "true") report("loading");
      if (!stageReady) return;
      if (graphicsCapability() !== "hardware") {
        setEnabled(false);
        setReady(false);
        report("fallback");
        return;
      }
      if (!observer && "IntersectionObserver" in window) {
        observer = new IntersectionObserver(
          ([entry]) => {
            setActive(entry.isIntersecting);
            if (entry.isIntersecting) setEnabled(true);
          },
          { rootMargin: "0px" },
        );
        observer.observe(node);
      } else if (!("IntersectionObserver" in window)) {
        setActive(true);
        setEnabled(true);
      }
    };
    const cancel = afterOpening(() => {
      stageReady = true;
      updateMode();
    }, true);
    updateMode();
    syncFallbackMorph();
    window.addEventListener("scroll", syncFallbackMorph, { passive: true });
    window.addEventListener("resize", syncFallbackMorph, { passive: true });
    window.addEventListener("eventra:graphics", updateMode);
    motion.addEventListener("change", updateMode);
    mobile.addEventListener("change", updateMode);
    coarsePointer.addEventListener("change", updateMode);
    return () => {
      cancel();
      delete document.documentElement.dataset.eventraHeroSceneState;
      observer?.disconnect();
      window.removeEventListener("scroll", syncFallbackMorph);
      window.removeEventListener("resize", syncFallbackMorph);
      window.removeEventListener("eventra:graphics", updateMode);
      motion.removeEventListener("change", updateMode);
      mobile.removeEventListener("change", updateMode);
      coarsePointer.removeEventListener("change", updateMode);
    };
  }, [failed]);

  const markReady = () => {
    setReady(true);
    document.documentElement.dataset.eventraHeroSceneState = "ready";
    window.dispatchEvent(new Event("eventra:hero-scene"));
  };

  const markContextLost = () => {
    setReady(false);
    document.documentElement.dataset.eventraHeroSceneState = "fallback";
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
      {Array.from({ length: 7 }, (_, i) => (
        <span key={i} className="fold-stage" data-fold={i + 1} />
      ))}
      <span className="hero-orb-ticket" />
      {enabled && !failed && (
        <HeroSceneBoundary onFailure={markFailed}>
          <Suspense fallback={null}>
            <HeroScene
              active={active}
              reducedMotion={reducedMotion}
              onReady={markReady}
              onFailure={markFailed}
              onContextLost={markContextLost}
            />
          </Suspense>
        </HeroSceneBoundary>
      )}
    </div>
  );
}
