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
