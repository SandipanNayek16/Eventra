import { expect, it } from "vitest";
import { QualityController, resolution } from "./graphics-quality";

it("starts balanced, tolerates one spike and catches intermittent pressure", () => {
  const q = new QualityController();
  q.sample(41);
  for (let i = 0; i < 48; i++) q.sample(16.67);
  expect(q.tier).toBe(1);
  for (let i = 0; i < 20; i++) q.sample(i % 2 ? 33 : 16);
  expect(q.tier).toBe(0);
  for (let i = 0; i < 300; i++) q.sample(16.67);
  expect(q.tier).toBe(0);
  for (let i = 0; i < 180; i++) q.sample(16.67);
  expect(q.tier).toBe(1);
  for (let i=0;i<360;i++) q.sample(16.67);
  expect(q.tier).toBe(2);
});
it("respects an explicit ceiling and protects slow hardware", () => {
  const q = new QualityController("high");
  for (let i = 0; i < 900; i++) q.sample(8.33);
  expect(q.tier).toBe(2);
  for (let i = 0; i < 3; i++) q.sample(20);
  expect(q.tier).toBe(1);
  q.select("ultra");
  expect(q.tier).toBe(3);
  for (let i = 0; i < 9; i++) q.sample(42);
  expect(q.tier).toBe(0);
});
it("caps both native resolution and total pixels", () => {
  expect(resolution(3, 500, 500, 1)).toBe(1);
  expect(resolution(3, 500, 500, 3)).toBe(2);
  expect(resolution(1, 2000, 2000, 3) ** 2 * 4e6).toBeLessThanOrEqual(600001);
});
