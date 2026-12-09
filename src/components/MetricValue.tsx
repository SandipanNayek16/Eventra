"use client";

import { animate, motion, useMotionValue, useReducedMotion, useTransform } from "motion/react";
import { useEffect } from "react";
import { motionEase, motionTiming } from "@/lib/motion";

export default function MetricValue({ value, label }: { value: number; label: string }) {
  const reducedMotion = useReducedMotion();
  const count = useMotionValue(reducedMotion ? value : 0);
  const rounded = useTransform(count, (current) => Math.round(current).toLocaleString());

  useEffect(() => {
    if (reducedMotion) {
      count.set(value);
      return;
    }
    const animation = animate(count, value, { duration: motionTiming.reveal, ease: motionEase.out });
    return animation.stop;
  }, [count, reducedMotion, value]);

  return (
    <motion.strong initial={reducedMotion ? false : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: reducedMotion ? 0 : motionTiming.base, ease: motionEase.out }} aria-label={`${value} ${label}`}>
      <motion.span aria-hidden="true">{rounded}</motion.span>
    </motion.strong>
  );
}
