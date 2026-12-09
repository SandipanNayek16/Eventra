"use client";

import { useEffect } from "react";
import { gsapEase, motionTiming } from "@/lib/motion";

export default function MarketingMotion() {
  useEffect(() => {
    const node = document.querySelector<HTMLElement>(".marketing");
    if (!node) return;
    const marketingRoot = node;
    const motionPreference = window.matchMedia("(prefers-reduced-motion: reduce)");

    let disposed = false;
    let importing = false;
    let revert: (() => void) | undefined;
    async function startMotion() {
      if (disposed || importing || revert || motionPreference.matches) return;
      importing = true;
      try {
        const [{ default: gsap }, { ScrollTrigger }] = await Promise.all([
          import("gsap"),
          import("gsap/ScrollTrigger"),
        ]);
        if (disposed || motionPreference.matches) return;
        gsap.registerPlugin(ScrollTrigger);
        const context = gsap.context(() => {
      const intro = gsap.timeline({ defaults: { ease: gsapEase } });
      intro
        .from(".nav .brand-mark", { scale: 0.55, rotation: -24, duration: motionTiming.base, transformOrigin: "50% 50%" })
        .from(".hero-eyebrow", { y: 14, autoAlpha: 0, duration: motionTiming.base }, "-=0.12")
        .from(".hero-line-inner", { yPercent: 112, duration: motionTiming.story, stagger: 0.1 }, "-=0.08")
        .from(".hero-copy > p, .hero-cta", { y: 16, autoAlpha: 0, duration: motionTiming.base, stagger: 0.08 }, "-=0.28");

      gsap.utils.toArray<HTMLElement>("[data-reveal]").forEach((element) => {
        gsap.fromTo(
          element,
          { y: 22 },
          {
            y: 0,
            duration: motionTiming.reveal,
            ease: gsapEase,
            scrollTrigger: { trigger: element, start: "top 86%", once: true },
          },
        );
      });

      const frames = gsap.utils.toArray<HTMLElement>("[data-story-frame]");
      const steps = gsap.utils.toArray<HTMLElement>("[data-story-step]");
      const progress = marketingRoot.querySelector<HTMLElement>("[data-story-progress]");
      const activateStep = (index: number) => {
        steps.forEach((step, i) => step.classList.toggle("is-active", i === index));
        frames.forEach((frame, i) => {
          frame.classList.toggle("is-active", i === index);
          gsap.set(frame, i === index
            ? { autoAlpha: 1, y: 0, scale: 1 }
            : { autoAlpha: 0, y: 14, scale: 0.985 });
        });
        if (progress) gsap.to(progress, { scaleX: (index + 1) / steps.length, duration: motionTiming.base, ease: gsapEase, overwrite: true });
      };

      steps.forEach((step, index) => {
        ScrollTrigger.create({
          trigger: step,
          start: "top 62%",
          end: "bottom 42%",
          onEnter: () => activateStep(index),
          onEnterBack: () => activateStep(index),
        });
      });

      gsap.fromTo(
        ".showcase-photo",
        { clipPath: "inset(8% 8% 8% 8% round 3px)", scale: 1.035 },
        {
          clipPath: "inset(0% 0% 0% 0% round 0px)",
          scale: 1,
          ease: "none",
          scrollTrigger: { trigger: ".story-stage", start: "top 86%", end: "bottom 18%", scrub: 0.4 },
        },
      );

      gsap.to(".hero-image", {
        yPercent: 5,
        ease: "none",
        scrollTrigger: { trigger: ".hero", start: "top top", end: "bottom top", scrub: 0.45 },
      });

      ScrollTrigger.refresh();
        }, marketingRoot);
        revert = () => context.revert();
      } catch {
        return;
      } finally {
        importing = false;
      }
    }
    const updateMotionPreference = () => {
      if (motionPreference.matches) {
        revert?.();
        revert = undefined;
      } else {
        void startMotion();
      }
    };
    motionPreference.addEventListener("change", updateMotionPreference);
    if (!motionPreference.matches) void startMotion();

    return () => {
      disposed = true;
      motionPreference.removeEventListener("change", updateMotionPreference);
      revert?.();
    };
  }, []);

  return null;
}
