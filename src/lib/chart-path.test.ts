import { expect, it } from "vitest";
import { chartPath } from "./chart-path";

it("keeps empty and single-point charts valid", () => {
  expect(chartPath([])).toBe("");
  expect(chartPath([{ x: 1, y: 2 }])).toBe("M 1 2");
});

it("passes through each sample with flat tangents at peaks", () => {
  const path = chartPath([{ x: 0, y: 0 }, { x: 3, y: 6 }, { x: 6, y: 0 }]);
  expect(path).toBe("M 0 0 C 1 2, 2 6, 3 6 C 4 6, 5 2, 6 0");
});
