"use client";

import {
  animate,
  motion,
  useMotionValue,
  useTransform,
} from "motion/react";
import { useEffect, useRef } from "react";
import { useCreativeMotion } from "@/components/CreativeEffects";
import { motionEase, motionTiming } from "@/lib/motion";
import { useWorkspacePreferences } from "@/components/workspace/preferences";

const introducedMetrics = new Set<string>();

export default function MetricValue({
  value,
  label,
}: {
  value: number;
  label: string;
}) {
  const motionAllowed = useCreativeMotion();
  const workspacePreferences = useWorkspacePreferences();
  const reducedMotion =
    !motionAllowed || workspacePreferences.motion !== "full";
  const count = useMotionValue(value);
  const introduced = useRef(false);
  const rounded = useTransform(count, (current) =>
    Math.round(current).toLocaleString(),
  );

  useEffect(() => {
    if (reducedMotion) {
      introduced.current = true;
      introducedMetrics.add(label);
      count.set(value);
      return;
    }
    if (!introduced.current) {
      introduced.current = true;
      if (!introducedMetrics.has(label)) {
        introducedMetrics.add(label);
        count.set(0);
      }
    }
    const animation = animate(count, value, {
      duration: motionTiming.reveal,
      ease: motionEase.out,
    });
    return animation.stop;
  }, [count, label, reducedMotion, value]);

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
