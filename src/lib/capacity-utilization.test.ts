import { describe, expect, it } from "vitest";
import { capacityUtilization } from "./capacity-utilization";

describe("capacity utilization", () => {
  it("distinguishes unconfigured and invalid capacity", () => {
    expect(capacityUtilization(0, 0).state).toBe("unset");
    expect(capacityUtilization(1, 0).state).toBe("invalid");
    expect(capacityUtilization(-1, 10).state).toBe("invalid");
    expect(capacityUtilization(1, NaN).state).toBe("invalid");
  });

  it("preserves fractional utilization and handles full capacity", () => {
    expect(capacityUtilization(0, 100).label).toBe("0%");
    expect(capacityUtilization(1, 3000).label).toBe("<0.1%");
    expect(capacityUtilization(1, 8).label).toBe("12.5%");
    expect(capacityUtilization(100, 100).label).toBe("100%");
    expect(capacityUtilization(110, 100)).toMatchObject({ label: "110%", percent: 100 });
  });
});
