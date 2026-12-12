"use client";

import Link from "next/link";
import { ArrowLeft, ArrowUpRight, RefreshCw, Sparkles } from "lucide-react";
import { motion } from "motion/react";
import { useEffect, useRef, useState, type PointerEvent } from "react";
import { motionEase, motionTiming } from "@/lib/motion";
import { usePrefersReducedMotion } from "@/lib/use-prefers-reduced-motion";
import LiquidSculptureStudy from "@/components/LiquidSculptureStudy";
import HolographicPassStudy from "@/components/HolographicPassStudy";
import MotionPatternGallery from "@/components/MotionPatternGallery";

const reveal = {
  hidden: { opacity: 0, y: 24, filter: "blur(8px)" },
  visible: { opacity: 1, y: 0, filter: "blur(0px)" },
};

const transitionChoices = ["LIQUID", "PORTAL", "EDITORIAL", "PIXEL"] as const;
type TransitionChoice = (typeof transitionChoices)[number];

export default function MotionLab() {
  const prefersReducedMotion = usePrefersReducedMotion();
  const traceRef = useRef<SVGPathElement>(null);
  const transitionRef = useRef<HTMLDivElement>(null);
  const transitionAnimationRef = useRef<Animation | null>(null);
  const animeCleanupRef = useRef<(() => void) | null>(null);
  const [textReplay, setTextReplay] = useState(0);
  const [choice, setChoice] = useState<TransitionChoice>("LIQUID");
  const [tilt, setTilt] = useState({ x: 0, y: 0 });

  useEffect(() => () => {
    animeCleanupRef.current?.();
    transitionAnimationRef.current?.cancel();
  }, []);

  async function replayVector() {
    const path = traceRef.current;
    if (!path) return;
    animeCleanupRef.current?.();
    const { animate, svg } = await import("animejs");
    const animation = animate(svg.createDrawable(path), {
      draw: "0 1",
      duration: prefersReducedMotion ? 0 : 1100,
      ease: "outExpo",
    });
    animeCleanupRef.current = () => animation.cancel();
  }

  function replayTransition() {
    const demo = transitionRef.current;
    if (!demo || prefersReducedMotion) return;
    const animations: Record<TransitionChoice, Keyframe[]> = {
      LIQUID: [
        { clipPath: "ellipse(150% 150% at 50% 0%)", transform: "scaleY(1)" },
        { clipPath: "ellipse(150% 0% at 50% 0%)", transform: "scaleY(.86)" },
      ],
      PORTAL: [
        { clipPath: "circle(150% at 50% 50%)", transform: "scale(1)" },
        { clipPath: "circle(0% at 50% 50%)", transform: "scale(.92)" },
      ],
      EDITORIAL: [
        { transform: "translateX(0)" },
        { transform: "translateX(-102%)" },
      ],
      PIXEL: [
        { opacity: 1, filter: "contrast(1)" },
        { opacity: 0, filter: "contrast(2)" },
      ],
    };
    transitionAnimationRef.current?.cancel();
    transitionAnimationRef.current = demo.animate(animations[choice], { duration: 520, easing: "cubic-bezier(.72, 0, .22, 1)" });
  }

  function updateTicketTilt(event: PointerEvent<HTMLDivElement>) {
    if (event.pointerType === "touch" || prefersReducedMotion) return;
    const bounds = event.currentTarget.getBoundingClientRect();
    setTilt({
      x: ((event.clientY - bounds.top) / bounds.height - 0.5) * -14,
      y: ((event.clientX - bounds.left) / bounds.width - 0.5) * 18,
    });
  }

  function resetTicketTilt() {
    setTilt({ x: 0, y: 0 });
  }

  const transition = { duration: prefersReducedMotion ? 0 : motionTiming.reveal, ease: motionEase.out };

  return (
    <main className="motion-lab">
      <header className="motion-lab-head">
        <div>
          <Link className="motion-lab-back" href="/" aria-label="Back to Eventra home"><ArrowLeft size={15} /> EVENTRA / MOTION STUDIES</Link>
          <h1>Motion, with<br /><em>a point of view.</em></h1>
          <p>Small, replayable studies from EVENTRA’s creative motion system. Each treatment has a distinct job, a lighter mobile path and a reduced-motion state.</p>
        </div>
        <span className="motion-lab-index">FIELD NOTES<br />10 SYSTEMS / 100 STUDIES</span>
      </header>

      <section className="motion-lab-grid" aria-label="Replayable motion studies">
        <motion.article className="motion-lab-card" variants={reveal} initial="hidden" whileInView="visible" viewport={{ once: true, amount: 0.25 }} transition={transition} whileHover={prefersReducedMotion ? undefined : { y: -5, borderColor: "#c0f27b5c" }}>
          <div className="motion-lab-card-copy"><span className="motion-lab-number">01 / VECTOR TRACE</span><h2>Signal, then shape.</h2><p>Anime.js draws the SVG mark on demand. The original path remains semantic and the sequence can be replayed.</p></div>
          <div className="motion-lab-stage">
            <svg className="motion-lab-line" viewBox="0 0 250 80" aria-hidden="true"><path ref={traceRef} d="M 8 48 C 38 8 70 8 96 44 S 152 82 181 42 S 220 10 242 40" /></svg>
          </div>
          <button className="motion-lab-replay" type="button" onClick={() => void replayVector()}><RefreshCw size={13} /> Replay vector</button>
        </motion.article>

        <motion.article className="motion-lab-card" variants={reveal} initial="hidden" whileInView="visible" viewport={{ once: true, amount: 0.25 }} transition={{ ...transition, delay: prefersReducedMotion ? 0 : 0.07 }} whileHover={prefersReducedMotion ? undefined : { y: -5, borderColor: "#c0f27b5c" }}>
          <div className="motion-lab-card-copy"><span className="motion-lab-number">02 / KINETIC TYPE</span><h2>Let the phrase breathe.</h2><p>Character timing shifts the emphasis while the full sentence remains available to assistive technology.</p></div>
          <div className="motion-lab-stage motion-lab-type" aria-label="Make a moment">
            <motion.div key={textReplay} aria-hidden="true" initial="hidden" animate="visible" variants={{ hidden: {}, visible: { transition: { staggerChildren: prefersReducedMotion ? 0 : 0.04 } } }}>
              {"MAKE A MOMENT".split("").map((character, index) => <motion.span key={`${textReplay}-${index}`} variants={{ hidden: { y: 34, opacity: 0, rotateX: -48 }, visible: { y: 0, opacity: 1, rotateX: 0 } }} transition={{ duration: prefersReducedMotion ? 0 : 0.58, ease: motionEase.out }}>{character === " " ? "\u00a0" : character}</motion.span>)}
            </motion.div>
          </div>
          <button className="motion-lab-replay" type="button" onClick={() => setTextReplay((value) => value + 1)}><RefreshCw size={13} /> Replay type</button>
        </motion.article>

        <motion.article className="motion-lab-card" variants={reveal} initial="hidden" whileInView="visible" viewport={{ once: true, amount: 0.25 }} transition={{ ...transition, delay: prefersReducedMotion ? 0 : 0.12 }} whileHover={prefersReducedMotion ? undefined : { y: -5, borderColor: "#c0f27b5c" }}>
          <div className="motion-lab-card-copy"><span className="motion-lab-number">03 / SPRING CONTROL</span><h2>Pull, settle, release.</h2><p>A magnetic action uses a damped spring controller while keeping its layout box and keyboard target fixed.</p></div>
          <div className="motion-lab-stage">
            <motion.button className="motion-lab-action" type="button" whileHover={prefersReducedMotion ? undefined : { scale: 1.045, x: 8 }} whileTap={prefersReducedMotion ? undefined : { scale: 0.98 }} transition={{ type: "spring", stiffness: 320, damping: 22 }}>
              <Sparkles size={16} /> Start something good <ArrowUpRight size={14} />
            </motion.button>
          </div>
          <span className="motion-lab-hint">HOVER OR FOCUS WITH THE KEYBOARD</span>
        </motion.article>

        <motion.article className="motion-lab-card" variants={reveal} initial="hidden" whileInView="visible" viewport={{ once: true, amount: 0.25 }} transition={{ ...transition, delay: prefersReducedMotion ? 0 : 0.18 }} whileHover={prefersReducedMotion ? undefined : { y: -5, borderColor: "#c0f27b5c" }}>
          <div className="motion-lab-card-copy"><span className="motion-lab-number">04 / FOIL STUDY</span><h2>A pass that catches light.</h2><p>The preview bends with the pointer and falls back to a still, layered ticket on touch and reduced-motion devices.</p></div>
          <div className="motion-lab-stage">
            <motion.div className="motion-lab-ticket" onPointerMove={updateTicketTilt} onPointerLeave={resetTicketTilt} onPointerCancel={resetTicketTilt} style={{ rotateX: tilt.x, rotateY: tilt.y, transformPerspective: 760 }} animate={{ rotateX: tilt.x, rotateY: tilt.y }} transition={{ type: "spring", stiffness: 180, damping: 22 }}>
              <small>EVENTRA / ALL ACCESS</small><strong>MAKE A MOMENT</strong><span>PASS 01 · ADMIT ONE</span>
            </motion.div>
          </div>
          <span className="motion-lab-hint">MOVE THE POINTER OVER THE PASS</span>
        </motion.article>

        <motion.article className="motion-lab-card motion-lab-transition-card" variants={reveal} initial="hidden" whileInView="visible" viewport={{ once: true, amount: 0.25 }} transition={{ ...transition, delay: prefersReducedMotion ? 0 : 0.24 }} whileHover={prefersReducedMotion ? undefined : { y: -5, borderColor: "#c0f27b5c" }}>
          <div className="motion-lab-card-copy"><span className="motion-lab-number">05 / ROUTE CHOREOGRAPHY</span><h2>Choose the next reveal.</h2><p>Auth, workspace, editor and event pages each use a different route transition rather than the same curtain.</p></div>
          <div className="motion-lab-stage">
            <div className="motion-lab-transition-stage" data-preview-style={choice.toLowerCase()}>
              <div className="motion-lab-transition-demo" ref={transitionRef}><span>THE NEXT CHAPTER</span></div>
              <div className="motion-lab-choice-list" aria-label="Transition style">
                {transitionChoices.map((option) => <button key={option} type="button" aria-pressed={choice === option} onClick={() => setChoice(option)}>{option}</button>)}
              </div>
            </div>
          </div>
          <button className="motion-lab-replay" type="button" onClick={replayTransition}><RefreshCw size={13} /> Replay {choice.toLowerCase()}</button>
        </motion.article>

        <motion.article className="motion-lab-card" variants={reveal} initial="hidden" whileInView="visible" viewport={{ once: true, amount: 0.25 }} transition={{ ...transition, delay: prefersReducedMotion ? 0 : 0.3 }} whileHover={prefersReducedMotion ? undefined : { y: -5, borderColor: "#c0f27b5c" }}>
          <div className="motion-lab-card-copy"><span className="motion-lab-number">06 / ORBITAL MARK</span><h2>Ambient, not endless.</h2><p>A small vector orbit adds depth to the brand system. It pauses when reduced motion is requested.</p></div>
          <div className="motion-lab-stage"><motion.div className="motion-lab-orbit" animate={prefersReducedMotion ? undefined : { rotate: 360 }} transition={{ duration: 12, ease: "linear", repeat: Infinity }} aria-hidden="true"><i /></motion.div></div>
          <span className="motion-lab-hint">SLOW ORBIT / PAUSES WHEN MOTION IS REDUCED</span>
        </motion.article>

        <motion.article className="motion-lab-card motion-lab-sculpture-card" variants={reveal} initial="hidden" whileInView="visible" viewport={{ once: true, amount: 0.25 }} transition={{ ...transition, delay: prefersReducedMotion ? 0 : 0.36 }} whileHover={prefersReducedMotion ? undefined : { y: -5, borderColor: "#c0f27b5c" }}>
          <div className="motion-lab-card-copy"><span className="motion-lab-number">07 / LIQUID METAL PROTOTYPE</span><h2>A surface in motion.</h2><p>A separately rendered, sculpted icosphere tests fluid vertex movement, studio reflections and pointer inertia against the event pass in the hero.</p></div>
          <div className="motion-lab-stage motion-lab-sculpture-stage"><LiquidSculptureStudy /></div>
          <span className="motion-lab-hint">POINTER RESPONSIVE / STATIC WEBGL FALLBACK</span>
        </motion.article>

        <motion.article className="motion-lab-card motion-lab-sculpture-card" variants={reveal} initial="hidden" whileInView="visible" viewport={{ once: true, amount: 0.25 }} transition={{ ...transition, delay: prefersReducedMotion ? 0 : 0.42 }} whileHover={prefersReducedMotion ? undefined : { y: -5, borderColor: "#c0f27b5c" }}>
          <div className="motion-lab-card-copy"><span className="motion-lab-number">08 / HOLOGRAPHIC PASS PROTOTYPE</span><h2>A ticket with real depth.</h2><p>A beveled three-dimensional pass layers physical reflections, foil interference, original typography and an illustrative scan mark. This is a composition study, not a valid attendee ticket.</p></div>
          <div className="motion-lab-stage motion-lab-pass-stage"><HolographicPassStudy /></div>
          <span className="motion-lab-hint">BEVELED GEOMETRY / POINTER-LIT FOIL / MOBILE FALLBACK</span>
        </motion.article>
      </section>

      <MotionPatternGallery />

      <footer className="motion-lab-footer"><Link href="/">← BACK TO EVENTRA</Link><span>FOCUSED MOTION / HUMAN PACE / CLEAN EXIT</span></footer>
    </main>
  );
}
