export const profiles = [
  { name: "low", dpr: 0.7, points: 72, detail: 0 },
  { name: "balanced", dpr: 1, points: 168, detail: 0.5 },
  { name: "high", dpr: 1.35, points: 260, detail: 0.8 },
  { name: "ultra", dpr: 2, points: 360, detail: 1 },
] as const;

// Evaluate sustained delivery, ignoring start/stop gaps. Recovery must be
// cheaper for substantially longer than degradation to avoid reallocating on jitter.
export class QualityController {
  tier = 3;
  private bad = 0;
  private good = 0;
  private samples = 0;
  private total = 0;
  private strained = 0;
  sample(ms: number) {
    if (ms <= 0 || ms > 400) return false;
    this.strained = ms >= 29 ? this.strained + 1 : 0;
    // Consecutive missed refreshes need a quicker response than isolated spikes.
    if (this.strained >= 5 && this.tier > 0) {
      this.tier = Math.max(0, this.tier - (this.tier === 3 ? 2 : 1));
      this.total = this.samples = this.strained = this.bad = this.good = 0;
      return true;
    }
    this.total += ms;
    if (++this.samples < 30) return false;
    const average = this.total / this.samples;
    this.total = this.samples = 0;
    this.bad = average > 21 ? this.bad + 1 : 0;
    this.good = average < 17.8 ? this.good + 1 : 0;
    const before = this.tier;
    if ((this.bad >= 2 || average > 30) && this.tier > 0) {
      this.tier--;
      this.bad = 0;
    } else if (
      this.good >= 12 &&
      this.tier < 3
    ) {
      this.tier++;
      this.good = 0;
    }
    return this.tier !== before;
  }
}
