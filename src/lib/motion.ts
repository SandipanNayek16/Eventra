export const motionTiming = {
  snap: 0.16,
  quick: 0.22,
  base: 0.36,
  reveal: 0.68,
  story: 0.82,
} as const;

export const motionEase = {
  out: [0.22, 1, 0.36, 1] as const,
  soft: [0.2, 0.75, 0.25, 1] as const,
  settle: [0.16, 1, 0.3, 1] as const,
};

export const gsapEase = "power3.out";

export type MotionQuality = "high" | "balanced" | "lite";

export function getMotionQuality(): MotionQuality {
  if (typeof window === "undefined") return "balanced";
  const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
  if (connection?.saveData) return "lite";
  const memory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory;
  if ((memory && memory <= 4) || (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 4)) return "balanced";
  return "high";
}

export function prefersReducedMotion() {
  return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function createMotionScope() {
  const cleanups = new Set<() => void>();
  let disposed = false;

  return {
    add(cleanup: () => void) {
      if (disposed) {
        cleanup();
        return () => undefined;
      }
      cleanups.add(cleanup);
      return () => {
        if (!cleanups.delete(cleanup)) return;
        cleanup();
      };
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      [...cleanups].reverse().forEach((cleanup) => cleanup());
      cleanups.clear();
    },
  };
}
