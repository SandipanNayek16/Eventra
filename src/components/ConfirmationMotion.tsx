"use client";

import type { ReactNode } from "react";
import { motion } from "motion/react";
import { usePrefersReducedMotion as useReducedMotion } from "@/lib/use-prefers-reduced-motion";
import { motionEase, motionTiming } from "@/lib/motion";

export default function ConfirmationMotion({ children }: { children: ReactNode }) {
  const reducedMotion = useReducedMotion();
  return (
    <motion.section
      className="confirmation"
      initial={reducedMotion ? false : { opacity: 0, y: 18 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: reducedMotion ? 0 : motionTiming.reveal, ease: motionEase.out }}
    >
      {children}
    </motion.section>
  );
}
