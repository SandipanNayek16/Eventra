"use client";
import { report as recordMetric } from "@/lib/metrics";
import { preference } from "@/lib/graphics-quality";

import { useLayoutEffect, useRef, useState } from "react";

function particles(canvas: HTMLCanvasElement, compact: boolean) {
  const ctx = canvas.getContext("2d");
  const word = canvas.parentElement?.querySelector<HTMLElement>(".opening-word");
  if (!ctx || !word) return () => {};
  const bounds = canvas.getBoundingClientRect();
  const wordBounds = word.getBoundingClientRect();
  if (!bounds.width) return () => {};
  const size = bounds.width;
  const scale = Math.min(devicePixelRatio, compact ? 1 : 1.5);
  canvas.width = canvas.height = Math.round(scale * size);
  const mask = document.createElement("canvas");
  // Read only the wordmark bounds. The particle canvas also covers the symbol.
  const maskScale = Math.min(1, 360 / Math.max(1, wordBounds.width));
  const maskWidth = Math.max(1, Math.ceil(wordBounds.width * maskScale));
  const maskHeight = Math.max(1, Math.ceil(wordBounds.height * maskScale));
  mask.width = maskWidth;
  mask.height = maskHeight;
  const ink = mask.getContext("2d", { willReadFrequently: true });
  if (!ink) return () => {};
  ink.scale(maskScale, maskScale);
  const style = getComputedStyle(word);
  ink.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
  ink.textAlign = "center";
  ink.textBaseline = "alphabetic";
  const metrics = ink.measureText("EVENTRA");
  const centerX = wordBounds.width / 2;
  const centerY = wordBounds.height / 2;
  ink.fillText("EVENTRA", centerX, centerY + (metrics.actualBoundingBoxAscent - metrics.actualBoundingBoxDescent) / 2, wordBounds.width * .92);
  const pixels = ink.getImageData(0, 0, mask.width, mask.height).data;
  const candidates: Array<{ x: number; y: number }> = [];
  const step = compact ? 4 : 5;
  for (let y = 0; y < mask.height; y += step) {
    for (let x = 0; x < mask.width; x += step) {
      if (pixels[(y * mask.width + x) * 4 + 3] > 150) candidates.push({
        x: x / maskScale + wordBounds.left - bounds.left,
        y: y / maskScale + wordBounds.top - bounds.top,
      });
    }
  }
  const stride = Math.max(1, Math.ceil(candidates.length / (compact ? 110 : 300)));
  const points = candidates.filter((_, index) => index % stride === 0).map((point, index) => ({
    ...point,
    dx: Math.cos(index * 2.39996) * size * (.15 + (index % 9) * .025),
    dy: Math.sin(index * 2.39996) * size * (.15 + (index % 9) * .025),
  }));
  const sprite = document.createElement("canvas");
  sprite.width = sprite.height = 32;
  const pen = sprite.getContext("2d");
  if (!pen) return () => {};
  const glow = pen.createRadialGradient(16, 16, 0, 16, 16, 16);
  glow.addColorStop(0, "#fff");
  glow.addColorStop(0.16, "#d6ff91");
  glow.addColorStop(0.35, "#d6ff9155");
  glow.addColorStop(1, "#d6ff9100");
  pen.fillStyle = glow;
  pen.fillRect(0, 0, 32, 32);
  ctx.scale(scale, scale);
  const start = performance.now();
  let last = -100,
    frame = 0;
  function draw(now: number) {
    if (!ctx || document.hidden) return;
    const t = Math.min(1, Math.max(0, now - start) / (compact ? 480 : 660));
    if (t >= 1) {
      ctx.clearRect(0, 0, size, size);
      return;
    }
    frame = requestAnimationFrame(draw);
    if (now - last < (compact ? 31 : 15)) return;
    last = now;
    ctx.clearRect(0, 0, size, size);
    ctx.globalAlpha = Math.min(1, t * 7) * Math.min(1, (1 - t) * 5);
    const scatter = (1 - Math.min(1, t / .78)) ** 3;
    for (const [i, point] of points.entries()) {
      const w = 3 + (i % 3);
      ctx.drawImage(
        sprite,
        point.x + point.dx * scatter - w / 2,
        point.y + point.dy * scatter - w / 2,
        w,
        w,
      );
    }
  }
  frame = requestAnimationFrame(draw);
  return () => cancelAnimationFrame(frame);
}

export default function BrandOpening() {
  const [removed, setRemoved] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const skip = useRef(() => {});
  useLayoutEffect(() => {
    const element = root.current;
    if (!element) return;
    const doc = document.documentElement;
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    const compact = matchMedia("(max-width:680px), (pointer:coarse)").matches;
    let finished = false,
      reveal = 0,
      deadline = 0,
      close = 0;
    let stop = () => {};
    function key(e: KeyboardEvent) {
      if (e.key === "Escape" || e.key === "Tab") finish();
    }
    function clean() {
      clearTimeout(reveal);
      clearTimeout(deadline);
      clearTimeout(close);
      stop();
      window.removeEventListener("keydown", key);
      window.removeEventListener("pagehide", finish);
      document.removeEventListener("visibilitychange", finish);
      motion.removeEventListener("change", finish);
    }
    function finish() {
      if (finished) return;
      finished = true;
      clean();
      if (element) element.hidden = true;
      setRemoved(true);
      try {
        sessionStorage.setItem("eventra:opening-seen", "1");
      } catch {}
      performance.mark("eventra:opening:done");
      doc.dataset.eventraOpening = "complete";
      doc.dataset.openingDone = "true";
      window.dispatchEvent(new Event("eventra:opening-done"));
    }
    skip.current = finish;
    // Defer the session write until the intro actually finishes (including a skip).
    let seen = false;
    try {
      seen = !!sessionStorage.getItem("eventra:opening-seen");
    } catch {}
    if (
      seen ||
      motion.matches ||
      preference() === "reduced" ||
      document.hidden ||
      location.hash ||
      scrollY > 0
    ) {
      finish();
    } else {
      element.hidden = false;
      performance.mark("eventra:opening:start");
      doc.dataset.eventraOpening = "active";
      deadline = window.setTimeout(() => {
        recordMetric("opening");
        finish();
      }, 1500);
      window.addEventListener("keydown", key);
      window.addEventListener("pagehide", finish);
      document.addEventListener("visibilitychange", finish);
      motion.addEventListener("change", finish);
      try {
        const canvas = element.querySelector("canvas");
        if (canvas) stop = particles(canvas, compact);
        reveal = window.setTimeout(
          () => {
            performance.mark("eventra:opening:exit");
            element.dataset.exit = "true";
            window.dispatchEvent(new Event("eventra:opening:exit-start"));
            close = window.setTimeout(finish, compact ? 360 : 430);
          },
          compact ? 500 : 660,
        );
      } catch {
        finish();
      }
    }
    return () => {
      clean();
      delete doc.dataset.openingDone;
      delete doc.dataset.eventraOpening;
    };
  }, []);
  if (removed) return null;
  return (
    <div ref={root} hidden className="brand-opening" data-opening>
      <div className="opening-panels" aria-hidden="true">
        {[0, 1, 2, 3].map((i) => (
          <span
            key={i}
            data-opening-panel
            className="opening-panel"
            style={{ animationDelay: i * 24 + "ms" }}
          />
        ))}
      </div>
      <canvas className="opening-particles" aria-hidden="true" />
      <div className="opening-content" aria-hidden="true">
        <svg
          width="88"
          height="52"
          viewBox="0 0 88 52"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.5"
        >
          <path
            pathLength="1"
            d="M5 5H83V19a7 7 0 0 0 0 14V47H5V33a7 7 0 0 0 0-14ZM60 5V47M46 15H25V37H46M25 26H40"
          />
        </svg>
        <div className="opening-word">
          {[..."EVENTRA"].map((letter, i) => (
            <span
              className="opening-letter"
              key={i}
              style={{ animationDelay: i * 28 + "ms" }}
            >
              {letter}
            </span>
          ))}
        </div>
        <span className="opening-note">EXPERIENCES START HERE</span>
      </div>
      <button
        type="button"
        className="opening-skip"
        onClick={() => skip.current()}
      >
        Skip intro <span aria-hidden="true">↗</span>
      </button>
    </div>
  );
}
