import { describe, expect, it } from "vitest";
import { localDayKey, shiftDay, shiftMonth, zonedDayKey } from "./calendar-dates";

describe("calendar date navigation", () => {
  it("crosses years and clamps month-end selections", () => {
    expect(shiftMonth("2026-12-31", 1)).toBe("2027-01-31");
    expect(shiftMonth("2028-01-31", 1)).toBe("2028-02-29");
    expect(shiftMonth("2027-03-31", -1)).toBe("2027-02-28");
    expect(shiftDay("2026-12-28", 7)).toBe("2027-01-04");
  });
  it("uses the event timezone for multi-day boundaries", () => {
    const start = new Date("2027-01-01T00:30:00Z");
    const end = new Date("2027-01-02T07:30:00Z");
    expect(zonedDayKey(start, "America/Los_Angeles")).toBe("2026-12-31");
    expect(zonedDayKey(end, "America/Los_Angeles")).toBe("2027-01-01");
    expect(zonedDayKey(start, "Asia/Kolkata")).toBe("2027-01-01");
    expect(localDayKey(new Date(2028, 1, 29))).toBe("2028-02-29");
  });
});
