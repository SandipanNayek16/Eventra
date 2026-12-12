"use client";

import { useEffect } from "react";
import { createMotionScope, gsapEase, motionTiming } from "@/lib/motion";

export default function MarketingMotion() {
  useEffect(() => {
    const root = document.querySelector<HTMLElement>(".marketing");
    if (!root) return;
    const marketingRoot = root;
    const motionPreference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const finePointer = window.matchMedia("(min-width: 960px) and (hover: hover) and (pointer: fine)");
    let disposed = false;
    let importing = false;
    let revert: (() => void) | undefined;
    let destroySmoothScroll: (() => void) | undefined;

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
        const cleanups = createMotionScope();

        if (finePointer.matches) {
          try {
            const { default: Lenis } = await import("lenis");
            if (disposed || motionPreference.matches || !finePointer.matches) return;
            const lenis = new Lenis({
              lerp: 0.085,
              smoothWheel: true,
              syncTouch: false,
              anchors: true,
              stopInertiaOnNavigate: true,
              respectReducedMotion: true,
            });
            const unsubscribe = lenis.on("scroll", ({ velocity }) => {
              ScrollTrigger.update();
              const normalizedVelocity = Math.max(-1, Math.min(1, velocity / 120));
              document.documentElement.style.setProperty("--scroll-velocity", normalizedVelocity.toFixed(3));
            });
            const ticker = (time: number) => lenis.raf(time * 1000);
            const restoreLagSmoothing = () => gsap.ticker.lagSmoothing(500, 33);
            gsap.ticker.lagSmoothing(0);
            gsap.ticker.add(ticker);
            destroySmoothScroll = () => {
              unsubscribe();
              gsap.ticker.remove(ticker);
              restoreLagSmoothing();
              lenis.destroy();
              document.documentElement.style.removeProperty("--scroll-velocity");
              destroySmoothScroll = undefined;
            };
            const stopSmoothScrollOnCoarseInput = () => {
              if (!finePointer.matches) destroySmoothScroll?.();
            };
            finePointer.addEventListener("change", stopSmoothScrollOnCoarseInput);
            cleanups.add(() => finePointer.removeEventListener("change", stopSmoothScrollOnCoarseInput));
            cleanups.add(() => destroySmoothScroll?.());
          } catch {
            // Native scroll and ScrollTrigger remain available if the optional smoother fails.
          }
        }

        const context = gsap.context(() => {
          const playHeroIntro = () => {
            if (disposed || marketingRoot.dataset.heroIntroStarted === "true") return;
            marketingRoot.dataset.heroIntroStarted = "true";
            const intro = gsap.timeline({
              defaults: { ease: gsapEase },
              onComplete: () => {
                marketingRoot.dataset.heroIntro = "complete";
                window.dispatchEvent(new Event("eventra:hero-intro:complete"));
              },
            });
            intro
              .fromTo(".hero-image", { clipPath: "inset(0 0 0 100%)", scale: 1.08 }, { clipPath: "inset(0 0 0 0%)", scale: 1, duration: motionTiming.story, ease: "power4.inOut" })
              .from(".nav .brand-mark", { scale: 0.45, rotation: -28, duration: motionTiming.base, transformOrigin: "50% 50%" }, "-=0.58")
              .from(".nav-links a, .nav-actions > *", { y: -12, autoAlpha: 0, duration: motionTiming.base, stagger: 0.045 }, "-=0.38")
              .from(".hero-eyebrow", { x: -18, autoAlpha: 0, duration: motionTiming.base }, "-=0.25")
              .fromTo(".hero-line-inner", { yPercent: 118, rotate: 1.5 }, { yPercent: 0, rotate: 0, duration: motionTiming.story, stagger: 0.085, ease: "power4.out" }, "-=0.16")
              .from(".hero-copy > p, .hero-cta", { y: 16, autoAlpha: 0, duration: motionTiming.base, stagger: 0.075 }, "-=0.3")
              .from(".hero-scene", { x: 24, scale: 0.94, autoAlpha: 0, duration: motionTiming.story }, "-=0.72")
              .from(".hero-caption span, .hero-scroll, .hero-index", { y: 8, autoAlpha: 0, duration: motionTiming.quick, stagger: 0.035 }, "-=0.38");
          };
          if (document.documentElement.dataset.eventraOpening === "active") {
            window.addEventListener("eventra:opening:exit-start", playHeroIntro);
            window.addEventListener("eventra:opening:complete", playHeroIntro);
            cleanups.add(() => {
              window.removeEventListener("eventra:opening:exit-start", playHeroIntro);
              window.removeEventListener("eventra:opening:complete", playHeroIntro);
            });
          } else playHeroIntro();

          gsap.utils.toArray<HTMLElement>("[data-reveal]").forEach((element) => {
            const kind = element.dataset.reveal;
            if (kind === "footer") {
              const revealOptions = {
                scrollTrigger: { trigger: element, start: "top 94%", once: true },
              };
              const rule = element.querySelector<HTMLElement>(".footer-rule");
              const items = element.querySelectorAll<HTMLElement>("[data-footer-item]");
              const mark = element.querySelector<HTMLElement>(".brand-mark");
              if (rule) {
                gsap.fromTo(rule, { scaleX: 0 }, {
                  scaleX: 1,
                  duration: motionTiming.story,
                  ease: "power3.inOut",
                  ...revealOptions,
                });
              }
              if (items.length) {
                gsap.fromTo(items, { y: 14, autoAlpha: 0 }, {
                  y: 0,
                  autoAlpha: 1,
                  duration: motionTiming.base,
                  stagger: 0.075,
                  ease: "power3.out",
                  ...revealOptions,
                });
              }
              if (mark) {
                gsap.fromTo(mark, { scale: 0.72, rotation: -24 }, {
                  scale: 1,
                  rotation: 0,
                  duration: motionTiming.story,
                  ease: "back.out(1.6)",
                  ...revealOptions,
                });
              }
              return;
            }
            if (kind === "stagger") {
              const items = element.querySelectorAll<HTMLElement>(".features article");
              gsap.fromTo(items, { y: 34, rotateX: 5, autoAlpha: 0 }, {
                y: 0,
                rotateX: 0,
                autoAlpha: 1,
                duration: motionTiming.reveal,
                stagger: 0.12,
                ease: "power3.out",
                scrollTrigger: { trigger: element, start: "top 78%", once: true },
              });
              return;
            }
            if (kind === "finale") {
              const title = element.querySelector<HTMLElement>("h2");
              gsap.fromTo(title, { clipPath: "inset(0 0 100% 0)", y: 18 }, {
                clipPath: "inset(0 0 0% 0)",
                y: 0,
                duration: motionTiming.story,
                ease: "power4.out",
                scrollTrigger: { trigger: element, start: "top 76%", once: true },
              });
              gsap.fromTo(element.querySelector(".button"), { scale: 0.94, autoAlpha: 0 }, {
                scale: 1,
                autoAlpha: 1,
                duration: motionTiming.base,
                ease: gsapEase,
                scrollTrigger: { trigger: element, start: "top 68%", once: true },
              });
              return;
            }
            const from = kind === "copy"
              ? { x: -34, autoAlpha: 0, clipPath: "inset(0 0 0 12%)" }
              : { y: 28, autoAlpha: 0, clipPath: "inset(0 0 100% 0)" };
            gsap.fromTo(element, from, {
              x: 0,
              y: 0,
              autoAlpha: 1,
              clipPath: "inset(0 0 0% 0)",
              duration: motionTiming.reveal,
              ease: "power3.out",
              scrollTrigger: { trigger: element, start: "top 82%", once: true },
            });
          });

          const frames = gsap.utils.toArray<HTMLElement>("[data-story-frame]");
          const steps = gsap.utils.toArray<HTMLElement>("[data-story-step]");
          const progress = marketingRoot.querySelector<HTMLElement>("[data-story-progress]");
          let currentStep = Math.max(0, steps.findIndex((step) => step.classList.contains("is-active")));
          let storyTransition: gsap.core.Timeline | undefined;
          const activateStep = (index: number) => {
            if (index === currentStep || !frames[index] || !steps[index]) return;
            storyTransition?.kill();
            frames.forEach((frame, frameIndex) => {
              frame.classList.toggle("is-active", frameIndex === currentStep);
              gsap.set(frame, { clearProps: "all" });
            });
            const previous = frames[currentStep];
            const next = frames[index];
            steps.forEach((step, stepIndex) => step.classList.toggle("is-active", stepIndex === index));
            if (previous) previous.style.zIndex = "1";
            next.style.zIndex = "2";
            next.classList.add("is-active");
            gsap.set(next, { autoAlpha: 0, x: 28, scale: 0.97, filter: "blur(9px)" });
            const nextCard = next.querySelector<HTMLElement>(".showcase-card, .story-live-card, .story-confirm-card");
            if (nextCard) gsap.set(nextCard, { y: 22, rotateY: 5, transformPerspective: 900 });
            storyTransition = gsap.timeline({
              defaults: { ease: "power3.out" },
              onComplete: () => {
                frames.forEach((frame, frameIndex) => {
                  frame.classList.toggle("is-active", frameIndex === index);
                  gsap.set(frame, { clearProps: "all" });
                });
                if (nextCard) gsap.set(nextCard, { clearProps: "transform" });
                storyTransition = undefined;
              },
            });
            if (previous) storyTransition.to(previous, { autoAlpha: 0, x: -25, scale: 0.985, filter: "blur(9px)", duration: motionTiming.base }, 0);
            storyTransition.to(next, { autoAlpha: 1, x: 0, scale: 1, filter: "blur(0px)", duration: motionTiming.story }, previous ? 0.07 : 0);
            if (nextCard) storyTransition.to(nextCard, { y: 0, rotateY: 0, duration: motionTiming.story, ease: "power4.out" }, "<0.08");
            if (progress) gsap.to(progress, { scaleX: (index + 1) / steps.length, duration: motionTiming.base, ease: gsapEase, overwrite: true });
            currentStep = index;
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

          gsap.fromTo(".showcase-photo", { clipPath: "inset(8% 8% 8% 8% round 2px)", scale: 1.045 }, {
            clipPath: "inset(0% 0% 0% 0% round 0px)",
            scale: 1,
            ease: "none",
            scrollTrigger: { trigger: ".story-stage", start: "top 86%", end: "bottom 18%", scrub: 0.5 },
          });

          gsap.to(".hero-image img", {
            yPercent: 5,
            ease: "none",
            scrollTrigger: { trigger: ".hero", start: "top top", end: "bottom top", scrub: 0.5 },
          });

          gsap.utils.toArray<HTMLElement>(".event-edition").forEach((card) => {
            const moveX = gsap.quickTo(card, "x", { duration: 0.48, ease: "power3.out" });
            const moveY = gsap.quickTo(card, "y", { duration: 0.48, ease: "power3.out" });
            const onMove = (event: PointerEvent) => {
              const bounds = card.getBoundingClientRect();
              moveX(((event.clientX - bounds.left) / bounds.width - 0.5) * 8);
              moveY(((event.clientY - bounds.top) / bounds.height - 0.5) * 8);
            };
            const onLeave = () => { moveX(0); moveY(0); };
            card.addEventListener("pointermove", onMove, { passive: true });
            card.addEventListener("pointerleave", onLeave, { passive: true });
            cleanups.add(() => {
              card.removeEventListener("pointermove", onMove);
              card.removeEventListener("pointerleave", onLeave);
            });
          });

          const story = marketingRoot.querySelector<HTMLElement>("[data-horizontal-story]");
          const windowElement = story?.querySelector<HTMLElement>("[data-horizontal-window]");
          const track = story?.querySelector<HTMLElement>("[data-horizontal-track]");
          const cards = track ? [...track.querySelectorAll<HTMLElement>(".event-edition")] : [];
          const status = story?.querySelector<HTMLElement>("[data-collection-index]");
          const progressBar = story?.querySelector<HTMLElement>("[data-collection-progress]");
          const previousButton = story?.querySelector<HTMLButtonElement>("[data-collection-prev]");
          const nextButton = story?.querySelector<HTMLButtonElement>("[data-collection-next]");
          if (story && windowElement && track && cards.length > 1) {
            const horizontalMedia = gsap.matchMedia();
            horizontalMedia.add("(min-width: 1100px) and (pointer: fine) and (prefers-reduced-motion: no-preference)", () => {
              story.classList.add("is-horizontal");
              const getDistance = () => Math.max(0, track.scrollWidth - windowElement.clientWidth);
              if (getDistance() < 8) {
                story.classList.remove("is-horizontal");
                return;
              }

              let trigger: ScrollTrigger | null = null;
              let requestedIndex: number | null = null;
              const getSlideProgress = (index: number) => {
                const distance = Math.max(1, getDistance());
                return Math.min(1, cards[index].offsetLeft / distance);
              };
              const getStoryIndex = (progress: number) => {
                let nearestIndex = 0;
                let nearestDistance = Number.POSITIVE_INFINITY;
                cards.forEach((_, index) => {
                  const distance = Math.abs(progress - getSlideProgress(index));
                  if (distance < nearestDistance) {
                    nearestDistance = distance;
                    nearestIndex = index;
                  }
                });
                return nearestIndex;
              };
              const updateControls = (instance: ScrollTrigger) => {
                const index = getStoryIndex(instance.progress);
                if (requestedIndex !== null && Math.abs(instance.progress - getSlideProgress(requestedIndex)) < 0.005) {
                  requestedIndex = null;
                }
                if (status) status.textContent = `${String(index + 1).padStart(2, "0")} / ${String(cards.length).padStart(2, "0")}`;
                if (progressBar) {
                  progressBar.style.setProperty("--collection-progress", String(instance.progress));
                  progressBar.setAttribute("aria-valuenow", String(Math.round(instance.progress * 100)));
                  progressBar.setAttribute("aria-valuetext", `Story ${index + 1} of ${cards.length}`);
                }
                if (previousButton) previousButton.disabled = instance.progress <= 0.005;
                if (nextButton) nextButton.disabled = instance.progress >= 0.995;
              };
              const goToStory = (index: number) => {
                if (!trigger) return;
                const safeIndex = Math.max(0, Math.min(cards.length - 1, index));
                requestedIndex = safeIndex;
                const progress = getSlideProgress(safeIndex);
                window.scrollTo({
                  top: trigger.start + (trigger.end - trigger.start) * progress,
                  behavior: "smooth",
                });
              };
              const onPrevious = () => {
                if (!trigger) return;
                const index = requestedIndex ?? getStoryIndex(trigger.progress);
                goToStory(index - 1);
              };
              const onNext = () => {
                if (!trigger) return;
                const index = requestedIndex ?? getStoryIndex(trigger.progress);
                goToStory(index + 1);
              };
              const onFocusIn = (event: FocusEvent) => {
                const target = event.target instanceof HTMLElement ? event.target : null;
                const focusedCard = target?.closest<HTMLElement>(".event-edition");
                if (!focusedCard) return;
                const index = cards.indexOf(focusedCard);
                if (index >= 0) goToStory(index);
              };
              const tween = gsap.to(track, {
                x: () => -getDistance(),
                ease: "none",
                scrollTrigger: {
                  trigger: story,
                  start: () => `top top+=${Math.max(72, document.querySelector(".nav")?.getBoundingClientRect().height ?? 72)}`,
                  end: () => `+=${Math.max(1, getDistance())}`,
                  pin: true,
                  scrub: 0.55,
                  anticipatePin: 1,
                  invalidateOnRefresh: true,
                  onUpdate: updateControls,
                },
              });
              trigger = tween.scrollTrigger ?? null;
              if (trigger) updateControls(trigger);
              previousButton?.addEventListener("click", onPrevious);
              nextButton?.addEventListener("click", onNext);
              story.addEventListener("focusin", onFocusIn);
              ScrollTrigger.refresh();

              return () => {
                previousButton?.removeEventListener("click", onPrevious);
                nextButton?.removeEventListener("click", onNext);
                story.removeEventListener("focusin", onFocusIn);
                story.classList.remove("is-horizontal");
                gsap.set(track, { clearProps: "transform" });
              };
            });
            cleanups.add(() => horizontalMedia.revert());
          }

          ScrollTrigger.refresh();
        }, marketingRoot);
        revert = () => {
          cleanups.dispose();
          context.revert();
        };
      } catch {
        // Static content remains fully readable if the optional motion layer fails.
      } finally {
        importing = false;
      }
    }

    const updatePreference = () => {
      if (motionPreference.matches) {
        revert?.();
        revert = undefined;
      } else {
        void startMotion();
      }
    };
    motionPreference.addEventListener("change", updatePreference);
    if (!motionPreference.matches) void startMotion();
    return () => {
      disposed = true;
      motionPreference.removeEventListener("change", updatePreference);
      revert?.();
    };
  }, []);

  return null;
}
