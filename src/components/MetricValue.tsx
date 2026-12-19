"use client";

import {
  animate,
  motion,
  useMotionValue,
  useTransform,
} from "motion/react";
import { useEffect } from "react";
import { usePrefersReducedMotion as useReducedMotion } from "@/lib/use-prefers-reduced-motion";
import { motionEase, motionTiming } from "@/lib/motion";
import { useWorkspacePreferences } from "@/components/workspace/preferences";

export default function MetricValue({
  value,
  label,
}: {
  value: number;
  label: string;
}) {
  const systemReduced = useReducedMotion();
  const workspacePreferences = useWorkspacePreferences();
  const reducedMotion =
    systemReduced || workspacePreferences.motion !== "full";
  const count = useMotionValue(value);
  const rounded = useTransform(count, (current) =>
    Math.round(current).toLocaleString(),
  );

  useEffect(() => {
    if (reducedMotion) {
      count.set(value);
      return;
    }
    const animation = animate(count, value, {
      duration: motionTiming.reveal,
      ease: motionEase.out,
    });
    return animation.stop;
  }, [count, reducedMotion, value]);

  return (
    <motion.strong
      initial={false}
      animate={{ opacity: 1, y: 0 }}
      transition={{
        duration: reducedMotion ? 0 : motionTiming.base,
        ease: motionEase.out,
      }}
      aria-label={`${value} ${label}`}
    >
      <motion.span aria-hidden="true">{rounded}</motion.span>
    </motion.strong>
  );
}
