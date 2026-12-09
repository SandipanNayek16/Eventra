import { describe, expect, it } from "vitest";
import {
  eventLocalToInstant,
  instantToEventLocal,
  localEventTimeProblem,
  LocalEventTimeError,
} from "./event-time";

describe("event-local date-time conversion", () => {
  it.each([
    ["Asia/Kolkata", "2027-06-10T18:30", "2027-06-10T13:00:00.000Z"],
    ["America/New_York", "2027-01-10T18:30", "2027-01-10T23:30:00.000Z"],
    ["America/New_York", "2027-07-10T18:30", "2027-07-10T22:30:00.000Z"],
    ["Europe/London", "2027-01-10T18:30", "2027-01-10T18:30:00.000Z"],
    ["Europe/London", "2027-07-10T18:30", "2027-07-10T17:30:00.000Z"],
    ["UTC", "2027-06-10T18:30", "2027-06-10T18:30:00.000Z"],
  ])("converts %s wall time without using the browser zone", (zone, local, utc) => {
    const instant = eventLocalToInstant(local, zone);
    expect(instant).toBe(utc);
    expect(instantToEventLocal(instant, zone)).toBe(local);
  });

  it.each([
    ["America/New_York", "2027-03-14T02:30"],
    ["Europe/London", "2027-03-28T01:30"],
  ])("rejects nonexistent spring-forward local time in %s", (zone, local) => {
    expect(localEventTimeProblem(local, zone)).toBe("nonexistent");
    expect(() => eventLocalToInstant(local, zone)).toThrow(LocalEventTimeError);
  });

  it.each([
    ["America/New_York", "2027-11-07T01:30"],
    ["Europe/London", "2027-10-31T01:30"],
  ])("requires a choice for ambiguous fall-back time in %s", (zone, local) => {
    expect(localEventTimeProblem(local, zone)).toBe("ambiguous");
    const error = (() => eventLocalToInstant(local, zone)) as unknown as () => void;
    expect(error).toThrow(/earlier or later/);
    const earlier = eventLocalToInstant(local, zone, "earlier");
    const later = eventLocalToInstant(local, zone, "later");
    expect(Date.parse(later) - Date.parse(earlier)).toBe(60 * 60 * 1000);
  });
});
