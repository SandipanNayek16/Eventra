"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";

const morphStart = [48,45,49.657,45,51,46.343,51,48,51,49.657,49.657,51,48,51,46.343,51,45,49.657,45,48,45,46.343,46.343,45,48,45];
const morphEnd = [49,9,71,9,88,26,88,48,88,69,70,87,49,87,28,87,10,69,10,48,10,27,27,9,49,9];

function pathForMorph(values: number[]) {
  const points = values.map((value) => value.toFixed(2));
  return `M ${points[0]} ${points[1]} C ${points[2]} ${points[3]} ${points[4]} ${points[5]} ${points[6]} ${points[7]} C ${points[8]} ${points[9]} ${points[10]} ${points[11]} ${points[12]} ${points[13]} C ${points[14]} ${points[15]} ${points[16]} ${points[17]} ${points[18]} ${points[19]} C ${points[20]} ${points[21]} ${points[22]} ${points[23]} ${points[24]} ${points[25]} Z`;
}

function announceOpeningComplete() {
  delete document.documentElement.dataset.eventraOpening;
  window.dispatchEvent(new Event("eventra:opening:complete"));
}

export default function BrandOpening() {
  const [visible, setVisible] = useState(false);
  const [phase, setPhase] = useState("IMAGINE.");
  const [progress, setProgress] = useState(0);
  const visibleRef = useRef(false);
  const readyRef = useRef(false);
  const enteredRef = useRef(false);
  const finishedRef = useRef(false);
  const gsapRef = useRef<typeof import("gsap").gsap | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const panelTimelineRef = useRef<{ kill: () => void } | null>(null);

  useEffect(() => {
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const small = window.matchMedia("(max-width: 680px), (pointer: coarse)");
    let cancelled = false;
    const completed = new Set<string>();
    const rafs: number[] = [];

    const finishNow = () => {
      if (finishedRef.current) return;
      finishedRef.current = true;
      panelTimelineRef.current?.kill();
      visibleRef.current = false;
      setVisible(false);
      try { sessionStorage.setItem("eventra:opening-seen", "1"); } catch { /* private browsing */ }
      announceOpeningComplete();
    };

    const close = () => {
      if (finishedRef.current) return;
      finishedRef.current = true;
      window.dispatchEvent(new Event("eventra:opening:exit-start"));
      const gsap = gsapRef.current;
      const panels = rootRef.current?.querySelectorAll<HTMLElement>("[data-opening-panel]");
      if (!gsap || !panels?.length) {
        visibleRef.current = false;
        setVisible(false);
        announceOpeningComplete();
        return;
      }
      const timeline = gsap.timeline({
        onComplete: () => {
          visibleRef.current = false;
          setVisible(false);
          announceOpeningComplete();
        },
      });
      panelTimelineRef.current = timeline;
      const content = rootRef.current?.querySelector(".opening-content");
      if (content) timeline.to(content, {
          autoAlpha: 0,
          y: -22,
          duration: 0.22,
          ease: "power2.in",
        }, 0);
      timeline.to(panels, {
        yPercent: -102,
        duration: 0.48,
        stagger: 0.055,
        ease: "power4.inOut",
      }, 0.06);
    };

    const maybeClose = () => {
      if (readyRef.current && visibleRef.current && enteredRef.current) close();
    };

    const mark = (name: string) => {
      if (cancelled || completed.has(name)) return;
      completed.add(name);
      setProgress(Math.round((completed.size / 3) * 100));
      setPhase(completed.size === 1 ? "CREATE." : completed.size === 2 ? "GATHER." : "EVENTRA.");
      if (completed.size === 3) {
        readyRef.current = true;
        if (!visibleRef.current) {
          try { sessionStorage.setItem("eventra:opening-seen", "1"); } catch { /* private browsing */ }
        }
        maybeClose();
      }
    };

    const waitForImage = () => new Promise<void>((resolve) => {
      const image = document.querySelector<HTMLImageElement>(".hero-image img");
      if (!image) { resolve(); return; }
      let done = false;
      const settle = () => {
        if (done) return;
        done = true;
        image.removeEventListener("load", settle);
        image.removeEventListener("error", settle);
        resolve();
      };
      image.addEventListener("load", settle, { once: true });
      image.addEventListener("error", settle, { once: true });
      if (image.complete) {
        if (typeof image.decode === "function") void image.decode().catch(() => undefined).finally(settle);
        else settle();
      }
      window.setTimeout(settle, 3200);
    }).then(() => mark("image"));

    const waitForScene = () => new Promise<void>((resolve) => {
      const root = document.documentElement;
      let settled = false;
      const settle = () => {
        if (settled) return;
        settled = true;
        window.removeEventListener("eventra:hero-scene", onScene);
        resolve();
      };
      const onScene = () => {
        const state = root.dataset.eventraHeroSceneState;
        if (state === "ready" || state === "fallback") settle();
      };
      onScene();
      if (settled) return;
      window.addEventListener("eventra:hero-scene", onScene);
      window.setTimeout(settle, 3600);
    }).then(() => mark("scene"));

    const skipForPreference = () => {
      if (motion.matches || small.matches) {
        cancelled = true;
        finishNow();
      }
    };
    motion.addEventListener("change", skipForPreference);
    small.addEventListener("change", skipForPreference);

    let seen = false;
    try { seen = sessionStorage.getItem("eventra:opening-seen") === "1"; } catch { seen = true; }
    if (seen || motion.matches || small.matches) {
      mark("image"); mark("scene"); mark("fonts");
      return () => {
        cancelled = true;
        motion.removeEventListener("change", skipForPreference);
        small.removeEventListener("change", skipForPreference);
      };
    }

    const readiness = Promise.all([
      waitForImage(),
      waitForScene(),
      (document.fonts?.ready ?? Promise.resolve()).then(() => mark("fonts")),
    ]);
    void readiness;

    rafs.push(requestAnimationFrame(() => rafs.push(requestAnimationFrame(() => {
      if (cancelled || readyRef.current) return;
      visibleRef.current = true;
      setVisible(true);
      document.documentElement.dataset.eventraOpening = "active";
      void import("gsap").then(({ default: gsap }) => {
        if (cancelled || !rootRef.current || finishedRef.current) return;
        gsapRef.current = gsap;
        const path = rootRef.current.querySelector<SVGPathElement>("[data-opening-symbol]");
        const morph = { progress: 0 };
        const timeline = gsap.timeline({
          onComplete: () => {
            enteredRef.current = true;
            maybeClose();
          },
        });
        panelTimelineRef.current = timeline;
        timeline.fromTo(rootRef.current?.querySelector(".opening-point"), {
          scale: 0.1,
          autoAlpha: 0,
        }, {
          scale: 1,
          autoAlpha: 1,
          duration: 0.26,
          ease: "back.out(2.2)",
        }, 0.1);
        if (path) {
          timeline.to(morph, {
            progress: 1,
            duration: 0.64,
            ease: "power3.out",
            onUpdate: () => {
              const points = morphStart.map((value, index) => value + (morphEnd[index] - value) * morph.progress);
              path.setAttribute("d", pathForMorph(points));
            },
          }, 0.08);
        }
        const point = rootRef.current.querySelector<HTMLElement>(".opening-point");
        if (point) timeline.to(point, {
          scale: 1.8,
          autoAlpha: 0,
          duration: 0.3,
          ease: "power2.in",
        }, 0.2);
        timeline.fromTo(rootRef.current?.querySelector(".opening-copy"), {
          y: 18,
          autoAlpha: 0,
        }, {
          y: 0,
          autoAlpha: 1,
          duration: 0.36,
          ease: "power3.out",
        }, 0.27);
      }).catch(() => {
        enteredRef.current = true;
        if (readyRef.current) close();
      });
    }))));

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && visibleRef.current) finishNow();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      cancelled = true;
      rafs.forEach(cancelAnimationFrame);
      motion.removeEventListener("change", skipForPreference);
      small.removeEventListener("change", skipForPreference);
      window.removeEventListener("keydown", onKeyDown);
      panelTimelineRef.current?.kill();
      if (visibleRef.current && !finishedRef.current) announceOpeningComplete();
    };
  }, []);

  if (!visible) return null;

  return (
    <div className="brand-opening" ref={rootRef} data-opening data-visible="true">
      <div className="opening-panels" aria-hidden="true">
        {Array.from({ length: 4 }, (_, index) => <span className="opening-panel" data-opening-panel key={index} />)}
      </div>
      <div className="opening-content">
        <div className="opening-mark" aria-hidden="true">
          <span className="opening-point" />
          <svg className="opening-symbol" viewBox="0 0 96 96">
            <path data-opening-symbol d={pathForMorph(morphStart)} />
          </svg>
        </div>
        <div className="opening-copy">
          <span className="opening-overline">KINETIC EXPERIENCES · EST. 2026</span>
          <span className="opening-word" aria-label={phase}>
            {Array.from(phase).map((letter, index) => (
              <span className="opening-letter" aria-hidden="true" style={{ "--letter-index": index } as CSSProperties} key={`${phase}-${index}`}>{letter === " " ? "\u00a0" : letter}</span>
            ))}
          </span>
          <span className="opening-rule" style={{ transform: `scaleX(${progress / 100})` }} />
          <span className="opening-subline" role="status" aria-live="polite">
            {progress < 100 ? "SETTING THE SCENE" : "THE ROOM IS READY"} <span>{String(progress).padStart(2, "0")}%</span>
          </span>
        </div>
      </div>
      <button className="opening-skip" type="button" onClick={() => {
        finishedRef.current = true;
        panelTimelineRef.current?.kill();
        visibleRef.current = false;
        setVisible(false);
        try { sessionStorage.setItem("eventra:opening-seen", "1"); } catch { /* private browsing */ }
        announceOpeningComplete();
      }}>SKIP INTRO <span aria-hidden="true">↗</span></button>
    </div>
  );
}
