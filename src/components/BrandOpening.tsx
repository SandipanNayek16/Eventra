"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { getMotionQuality } from "@/lib/motion";

const morphStart = [48,45,49.657,45,51,46.343,51,48,51,49.657,49.657,51,48,51,46.343,51,45,49.657,45,48,45,46.343,46.343,45,48,45];
const morphEnd = [49,9,71,9,88,26,88,48,88,69,70,87,49,87,28,87,10,69,10,48,10,27,27,9,49,9];
const openingPhases = ["A LITTLE ANTICIPATION.", "THE ROOM TAKES SHAPE.", "EVERYONE, HERE.", "EVENTRA / 2026"];

function pathForMorph(values: number[]) {
  const points = values.map((value) => value.toFixed(2));
  return `M ${points[0]} ${points[1]} C ${points[2]} ${points[3]} ${points[4]} ${points[5]} ${points[6]} ${points[7]} C ${points[8]} ${points[9]} ${points[10]} ${points[11]} ${points[12]} ${points[13]} C ${points[14]} ${points[15]} ${points[16]} ${points[17]} ${points[18]} ${points[19]} C ${points[20]} ${points[21]} ${points[22]} ${points[23]} ${points[24]} ${points[25]} Z`;
}

function announceOpeningComplete() {
  delete document.documentElement.dataset.eventraOpening;
  window.dispatchEvent(new Event("eventra:opening:complete"));
}

function rememberOpening() {
  try { sessionStorage.setItem("eventra:opening-seen", "1"); } catch { /* private browsing */ }
}

function createParticleRenderer(canvas: HTMLCanvasElement, path: SVGPathElement, compact: boolean, quality: ReturnType<typeof getMotionQuality>) {
  const context = canvas.getContext("2d", { alpha: true });
  const bounds = canvas.getBoundingClientRect();
  if (!context || !bounds.width || !bounds.height) return () => undefined;

  const ratio = Math.min(window.devicePixelRatio || 1, compact ? 1.15 : 1.5);
  canvas.width = Math.round(bounds.width * ratio);
  canvas.height = Math.round(bounds.height * ratio);
  context.setTransform(ratio, 0, 0, ratio, 0, 0);

  const count = quality === "lite" ? 28 : compact ? 46 : quality === "balanced" ? 68 : 112;
  const length = path.getTotalLength();
  const transform = path.getScreenCTM();
  const svg = path.ownerSVGElement;
  const particles = Array.from({ length: count }, (_, index) => {
    const point = path.getPointAtLength((index / count) * length);
    const target = svg?.createSVGPoint();
    if (target) {
      target.x = point.x;
      target.y = point.y;
    }
    const screen = target && transform ? target.matrixTransform(transform) : { x: bounds.width / 2, y: bounds.height / 2 };
    const seed = (index * 137.508) % 360;
    const angle = (seed * Math.PI) / 180;
    const radius = Math.max(bounds.width, bounds.height) * (0.34 + ((index * 17) % 35) / 100);
    return {
      x: bounds.width / 2 + Math.cos(angle) * radius,
      y: bounds.height / 2 + Math.sin(angle) * radius,
      targetX: screen.x,
      targetY: screen.y,
      delay: (index % 13) / 18,
      radius: 0.8 + ((index * 7) % 11) / 10,
      hue: index % 5 === 0 ? "#fff7df" : "#c6fa7b",
    };
  });

  return (progress: number, pulse = 0) => {
    context.clearRect(0, 0, bounds.width, bounds.height);
    context.globalCompositeOperation = "lighter";
    particles.forEach((particle, index) => {
      const local = Math.max(0, Math.min(1, (progress - particle.delay) / (1 - particle.delay)));
      const eased = 1 - Math.pow(1 - local, 3);
      const drift = (1 - eased) * Math.sin(pulse * 0.0015 + index) * 8;
      const x = particle.x + (particle.targetX - particle.x) * eased + drift;
      const y = particle.y + (particle.targetY - particle.y) * eased - drift * 0.45;
      const alpha = Math.min(0.92, 0.12 + eased * 0.8);
      context.globalAlpha = alpha;
      context.fillStyle = particle.hue;
      context.shadowColor = particle.hue;
      context.shadowBlur = 9 + eased * 13;
      context.beginPath();
      context.arc(x, y, particle.radius * (0.65 + eased * 0.45), 0, Math.PI * 2);
      context.fill();
    });
    context.globalAlpha = 1;
    context.globalCompositeOperation = "source-over";
  };
}

export default function BrandOpening() {
  const [visible, setVisible] = useState(false);
  const [phase, setPhase] = useState(openingPhases[0]);
  const [progress, setProgress] = useState(0);
  const visibleRef = useRef(false);
  const readyRef = useRef(false);
  const enteredRef = useRef(false);
  const finishedRef = useRef(false);
  const gsapRef = useRef<typeof import("gsap").gsap | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const panelTimelineRef = useRef<{ kill: () => void } | null>(null);
  const animeCleanupRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const compact = window.matchMedia("(max-width: 680px), (pointer: coarse)");
    const quality = getMotionQuality();
    let cancelled = false;
    const completed = new Set<string>();
    const rafs: number[] = [];

    const finishNow = () => {
      if (finishedRef.current) return;
      finishedRef.current = true;
      panelTimelineRef.current?.kill();
      animeCleanupRef.current?.();
      visibleRef.current = false;
      setVisible(false);
      rememberOpening();
      announceOpeningComplete();
    };

    const close = () => {
      if (finishedRef.current) return;
      finishedRef.current = true;
      rememberOpening();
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
      const content = rootRef.current?.querySelector<HTMLElement>(".opening-content");
      const canvas = rootRef.current?.querySelector<HTMLElement>(".opening-particles");
      if (content) timeline.to(content, { autoAlpha: 0, y: -22, duration: 0.22, ease: "power2.in" }, 0);
      if (canvas) timeline.to(canvas, { autoAlpha: 0, duration: 0.24, ease: "power1.out" }, 0);
      timeline.to(panels, { yPercent: -102, duration: 0.48, stagger: 0.055, ease: "power4.inOut" }, 0.06);
    };

    const maybeClose = () => {
      if (readyRef.current && visibleRef.current && enteredRef.current) close();
    };

    const mark = (name: string) => {
      if (cancelled || completed.has(name)) return;
      completed.add(name);
      const nextProgress = Math.round((completed.size / 3) * 100);
      setProgress(nextProgress);
      setPhase(openingPhases[completed.size]);
      if (completed.size === 3) {
        readyRef.current = true;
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
      if (reducedMotion.matches) {
        cancelled = true;
        finishNow();
      }
    };
    reducedMotion.addEventListener("change", skipForPreference);

    let seen = false;
    try { seen = sessionStorage.getItem("eventra:opening-seen") === "1"; } catch { seen = true; }
    if (seen || reducedMotion.matches) {
      mark("image"); mark("scene"); mark("fonts");
      return () => {
        cancelled = true;
        reducedMotion.removeEventListener("change", skipForPreference);
      };
    }

    void Promise.all([
      waitForImage(),
      waitForScene(),
      (document.fonts?.ready ?? Promise.resolve()).then(() => mark("fonts")),
    ]);

    rafs.push(requestAnimationFrame(() => rafs.push(requestAnimationFrame(() => {
      if (cancelled) return;
      visibleRef.current = true;
      setVisible(true);
      document.documentElement.dataset.eventraOpening = "active";
      void Promise.allSettled([import("gsap"), import("animejs")]).then(([gsapResult, animeResult]) => {
        if (cancelled || !rootRef.current || finishedRef.current) return;
        if (gsapResult.status !== "fulfilled") {
          enteredRef.current = true;
          if (readyRef.current) close();
          return;
        }
        const gsap = gsapResult.value.default;
        gsapRef.current = gsap;
        const path = rootRef.current.querySelector<SVGPathElement>("[data-opening-symbol]");
        const particleCanvas = rootRef.current.querySelector<HTMLCanvasElement>("[data-opening-particles]");
        const drawParticles = path && particleCanvas ? createParticleRenderer(particleCanvas, path, compact.matches, quality) : () => undefined;
        const morph = { progress: 0 };
        const assembly = { progress: 0 };
        const scramble = { progress: 0 };
        const openingLetters = [...rootRef.current.querySelectorAll<HTMLElement>(".opening-letter")];
        const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
        const timeline = gsap.timeline({
          onComplete: () => {
            enteredRef.current = true;
            maybeClose();
          },
        });
        panelTimelineRef.current = timeline;
        timeline
          .fromTo(rootRef.current.querySelector(".opening-mark"), { scale: 0.82, rotate: -14, autoAlpha: 0 }, { scale: 1, rotate: 0, autoAlpha: 1, duration: 0.68, ease: "elastic.out(1, 0.58)" }, 0.05)
          .to(morph, {
            progress: 1,
            duration: compact.matches ? 0.5 : 0.7,
            ease: "power3.out",
            onUpdate: () => {
              if (!path) return;
              const points = morphStart.map((value, index) => value + (morphEnd[index] - value) * morph.progress);
              path.setAttribute("d", pathForMorph(points));
            },
          }, 0.08)
          .to(assembly, {
            progress: 1,
            duration: compact.matches ? 0.8 : 1.05,
            ease: "power3.out",
            onUpdate: () => drawParticles(assembly.progress, performance.now()),
          }, 0.12)
          .fromTo(rootRef.current.querySelectorAll(".opening-letter"), { yPercent: 110, opacity: 0, rotateX: -42 }, {
            yPercent: 0,
            opacity: 1,
            rotateX: 0,
            duration: 0.74,
            stagger: 0.022,
            ease: "power4.out",
          }, 0.36)
          .to(scramble, {
            progress: 1,
            duration: 0.96,
            ease: "none",
            onUpdate: () => openingLetters.forEach((letter, index) => {
              const original = letter.getAttribute("data-opening-glyph") ?? "";
              if (!original.trim()) return;
              const resolved = scramble.progress >= 0.34 + (index / Math.max(1, openingLetters.length)) * 0.58;
              const glyph = resolved ? original : alphabet[(index * 11 + Math.floor(scramble.progress * 43)) % alphabet.length];
              if (letter.textContent !== glyph) letter.textContent = glyph;
            }),
          }, 0.36)
          .fromTo(rootRef.current.querySelector(".opening-overline"), { x: -18, autoAlpha: 0 }, { x: 0, autoAlpha: 1, duration: 0.44, ease: "power3.out" }, 0.52)
          .fromTo(rootRef.current.querySelector(".opening-stamp"), { x: 26, autoAlpha: 0, rotate: 5 }, { x: 0, autoAlpha: 1, rotate: 0, duration: 0.5, ease: "power3.out" }, 0.72);

        if (path) path.style.fillOpacity = "0.12";
        drawParticles(0, performance.now());
        if (animeResult.status === "fulfilled" && path) {
          const { animate, svg: animeSvg } = animeResult.value;
          const trace = rootRef.current.querySelector<SVGPathElement>("[data-opening-trace]");
          if (trace) {
            const animation = animate(animeSvg.createDrawable(trace), {
              draw: "0 1",
              duration: compact.matches ? 920 : 1280,
              delay: 180,
              ease: "outExpo",
            });
            animeCleanupRef.current = () => animation.cancel();
          }
        }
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
      reducedMotion.removeEventListener("change", skipForPreference);
      window.removeEventListener("keydown", onKeyDown);
      panelTimelineRef.current?.kill();
      animeCleanupRef.current?.();
      if (visibleRef.current && !finishedRef.current) announceOpeningComplete();
    };
  }, []);

  if (!visible) return null;

  return (
    <div className="brand-opening" ref={rootRef} data-opening data-visible="true">
      <div className="opening-panels" aria-hidden="true">
        {Array.from({ length: 4 }, (_, index) => <span className="opening-panel" data-opening-panel key={index} />)}
      </div>
      <canvas className="opening-particles" data-opening-particles aria-hidden="true" />
      <div className="opening-content">
        <div className="opening-mark" aria-hidden="true">
          <svg className="opening-symbol" viewBox="0 0 96 96">
            <path data-opening-symbol d={pathForMorph(morphStart)} />
            <path data-opening-trace d="M 18 49 C 18 31 31 18 49 18 C 67 18 80 31 80 49 C 80 67 67 80 49 80 C 31 80 18 67 18 49 Z" />
          </svg>
          <span className="opening-orbit opening-orbit-one" />
          <span className="opening-orbit opening-orbit-two" />
        </div>
        <div className="opening-copy">
          <span className="opening-overline"><span>EVENTRA STUDIO</span><span>FIRST LIGHT / 2026</span></span>
          <div className="opening-word-wrap" aria-live="off">
            <span className="opening-word" aria-label={phase} key={phase}>
              {Array.from(phase).map((letter, index) => (
                <span className="opening-letter" aria-hidden="true" data-opening-glyph={letter === " " ? "\u00a0" : letter} style={{ "--letter-index": index } as CSSProperties} key={`${phase}-${index}`}>{letter === " " ? "\u00a0" : letter}</span>
              ))}
            </span>
          </div>
          <div className="opening-underlay" aria-hidden="true">PEOPLE / PLACE / POSSIBILITY</div>
          <span className="opening-rule" style={{ transform: `scaleX(${progress / 100})` }} />
          <span className="opening-subline" role="status" aria-live="polite">
            {progress < 100 ? "SETTING THE SCENE" : "THE ROOM IS READY"} <span>{String(progress).padStart(2, "0")}%</span>
          </span>
        </div>
      </div>
      <span className="opening-stamp" aria-hidden="true">ONE NIGHT<br />MANY STORIES</span>
      <button className="opening-skip" type="button" onClick={() => {
        finishedRef.current = true;
        panelTimelineRef.current?.kill();
        animeCleanupRef.current?.();
        visibleRef.current = false;
        setVisible(false);
        rememberOpening();
        announceOpeningComplete();
      }}>SKIP INTRO <span aria-hidden="true">↗</span></button>
    </div>
  );
}
