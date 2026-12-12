"use client";

import Link from "@/components/AppLink";
import { useEffect, useRef, type ComponentProps } from "react";

export default function MagneticLink({
  children,
  ...props
}: ComponentProps<typeof Link>) {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const inner = ref.current,
      link = inner?.parentElement;
    if (!inner || !link) return;
    const fine = matchMedia(
      "(pointer:fine) and (prefers-reduced-motion:no-preference)",
    );
    let x = 0,
      y = 0,
      vx = 0,
      vy = 0,
      tx = 0,
      ty = 0,
      frame = 0,
      last = 0,
      bounds: DOMRect | undefined;
    const run = (now: number) => {
      const dt = Math.min(0.032, (now - last) / 1000);
      last = now;
      vx += (330 * (tx - x) - 25 * vx) * dt;
      vy += (330 * (ty - y) - 25 * vy) * dt;
      x += vx * dt;
      y += vy * dt;
      if (
        Math.abs(x - tx) + Math.abs(y - ty) + Math.abs(vx) + Math.abs(vy) <
        0.025
      ) {
        frame = 0;
        x = tx;
        y = ty;
        vx = vy = 0;
      } else frame = requestAnimationFrame(run);
      inner.style.transform = "translate3d(" + x + "px," + y + "px,0)";
    };
    const start = () => {
      if (!frame) {
        last = performance.now();
        frame = requestAnimationFrame(run);
      }
    };
    const move = (e: PointerEvent) => {
      if (!fine.matches || e.pointerType === "touch") return;
      bounds ??= link.getBoundingClientRect();
      tx = ((e.clientX - bounds.left) / bounds.width - 0.5) * 16;
      ty = ((e.clientY - bounds.top) / bounds.height - 0.5) * 10;
      start();
    };
    const release = () => {
      bounds = undefined;
      tx = ty = 0;
      if (x || y) start();
    };
    link.addEventListener("pointermove", move);
    link.addEventListener("pointerleave", release);
    link.addEventListener("pointercancel", release);
    fine.addEventListener("change", release);
    window.addEventListener("scroll", release, { passive: true });
    window.addEventListener("resize", release);
    return () => {
      cancelAnimationFrame(frame);
      link.removeEventListener("pointermove", move);
      link.removeEventListener("pointerleave", release);
      link.removeEventListener("pointercancel", release);
      fine.removeEventListener("change", release);
      window.removeEventListener("scroll", release);
      window.removeEventListener("resize", release);
    };
  }, []);
  return (
    <Link {...props} data-magnetic>
      <span ref={ref} className="magnetic-link-inner" data-magnetic-inner>
        {children}
      </span>
    </Link>
  );
}
