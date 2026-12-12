import { describe, expect, it } from "vitest";
import { QualityController, profiles } from "./graphics-quality";

describe("frame-time quality", () => {
  it("keeps ultra for isolated slow frames, lowers on sustained cost, then recovers cautiously", () => {
    const quality = new QualityController();
    const sample = (frames: number, ms: number) => {
      for (let i = 0; i < frames; i++) quality.sample(ms);
    };
    expect(profiles[quality.tier]).toMatchObject({
      name: "ultra",
      points: 360,
      dpr: 2,
    });
    sample(1, 64);
    sample(29, 16);
    expect(quality.tier).toBe(3);
    sample(60, 25);
    expect(quality.tier).toBe(2);
    sample(300, 16.67);
    expect(quality.tier).toBe(2);
    sample(60, 16.67);
    expect(quality.tier).toBe(3);
    sample(150, 42);
    sample(300, 900);
    expect(quality.tier).toBe(0);
  });
});
