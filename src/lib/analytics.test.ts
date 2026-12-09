import { describe, expect, it } from "vitest";
import { aggregateRegistrationAnalytics } from "./analytics";

describe("registration analytics aggregation", () => {
  it("groups daily counts using the event timezone, not the UTC date", () => {
    const result = aggregateRegistrationAnalytics({
      timeZone: "Asia/Kolkata",
      startDate: "2026-12-09",
      endDate: "2026-12-10",
      granularity: "day",
      registrations: [
        { createdAt: new Date("2026-12-08T19:00:00.000Z"), ticketId: "general" },
        { createdAt: new Date("2026-12-09T18:30:00.000Z"), ticketId: "vip" },
      ],
      tickets: [
        { id: "general", name: "General", capacity: 20, sold: 1 },
        { id: "vip", name: "VIP", capacity: 5, sold: 1 },
      ],
    });
    expect(result.trend).toEqual([
      { date: "2026-12-09", count: 1 },
      { date: "2026-12-10", count: 1 },
    ]);
    expect(result.ticketDistribution.map(({ count }) => count)).toEqual([1, 1]);
  });

  it("groups weekly counts from Monday and returns zero rows for empty categories", () => {
    const result = aggregateRegistrationAnalytics({
      timeZone: "UTC",
      startDate: "2026-12-09",
      endDate: "2026-12-17",
      granularity: "week",
      registrations: [{ createdAt: new Date("2026-12-10T10:00:00Z"), ticketId: "general" }],
      tickets: [
        { id: "general", name: "General", capacity: 10, sold: 1 },
        { id: "vip", name: "VIP", capacity: 3, sold: 0 },
      ],
    });
    expect(result.trend).toEqual([
      { date: "2026-12-07", count: 1 },
      { date: "2026-12-14", count: 0 },
    ]);
    expect(result.ticketDistribution[1].count).toBe(0);
  });
});
