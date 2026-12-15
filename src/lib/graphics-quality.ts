export const profiles = [
  { name: "lite", dpr: 0.65, pixels: 180000, points: 72, detail: 0 },
  { name: "balanced", dpr: 1, pixels: 440000, points: 168, detail: 0.4 },
  { name: "high", dpr: 1.35, pixels: 990000, points: 260, detail: 0.8 },
  { name: "ultra", dpr: 2, pixels: 1800000, points: 360, detail: 1 },
] as const;
export const modes = [
  "auto",
  "ultra",
  "high",
  "balanced",
  "lite",
  "reduced",
] as const;
export type Mode = (typeof modes)[number];
export const graphicsKey = "eventra:graphics";
export function preference(): Mode {
  try {
    const value =
      document.documentElement.dataset.graphics ??
      localStorage.getItem(graphicsKey);
    return modes.find((mode) => mode === value) ?? "auto";
  } catch {
    return "auto";
  }
}
export function resolution(
  tier: number,
  width: number,
  height: number,
  native: number,
) {
  const p = profiles[tier];
  return Math.min(
    native,
    p.dpr,
    Math.sqrt(p.pixels / Math.max(1, width * height)),
  );
}

export class QualityController {
  tier = 1;
  private ceiling = 3;
  private samples = new Float32Array(48);
  private sorted = new Float32Array(48);
  private count = 0;
  private slow = 0;
  private healthy = 0;
  private cooldown = 0;
  private budget = 1000 / 60;

  constructor(mode: Mode = "auto") {
    this.select(mode);
  }
  select(mode: Mode) {
    const index = profiles.findIndex((p) => p.name === mode);
    this.ceiling = index < 0 ? 3 : index;
    this.tier = index < 0 ? 1 : index;
    this.cooldown = this.healthy = this.slow = this.count = 0;
  }
  private change(step: number) {
    this.tier += step;
    this.count = this.slow = this.healthy = 0;
    this.cooldown = step < 0 ? 3000 : 1400;
    return true;
  }
  // Only active intervals enter this window. A faster display must demonstrate
  // its cadence repeatedly before we shorten the missed-refresh threshold.
  sample(ms: number) {
    if (!(ms > 0 && ms <= 400)) return false;
    this.cooldown = Math.max(0, this.cooldown - ms);
    this.samples[this.count++ % 48] = ms;
    this.slow = ms > 1.6 * this.budget ? this.slow + 1 : 0;
    if (this.tier && this.slow >= 3) return this.change(-1);
    if (this.count < 12 || this.count % 6) return false;
    const n = Math.min(48, this.count);
    const window = this.sorted.subarray(0, n);
    window.set(this.samples.subarray(0, n));
    window.sort();
    if (n >= 24)
      this.budget = Math.max(
        6,
        Math.min(1000 / 60, window[Math.floor(n * 0.25)]),
      );
    let missed = 0,
      sum = 0;
    for (const dt of window) {
      if (dt > this.budget * 1.48) missed++;
      sum += dt;
    }
    const average = sum / n,
      p95 = window[Math.ceil(n * 0.95) - 1];
    if (
      this.tier &&
      (missed / n >= 0.15 ||
        average > this.budget * 1.28 ||
        (n === 48 && p95 > this.budget * 1.55))
    )
      return this.change(-1);
    this.healthy =
      !this.cooldown &&
      p95 < this.budget * 1.2 &&
      average < this.budget * 1.08 &&
      !missed
        ? this.healthy + 6 * average
        : 0;
    if (this.healthy >= 4200 && this.tier < this.ceiling) return this.change(1);
    return false;
  }
}
