import { describe, expect, it } from "vitest";
import { registrationAvailability } from "./registration-availability";

const now = new Date("2027-01-01T12:00:00.000Z");
const base = {
  now,
  published: true,
  cancelled: false,
  manuallyClosed: false,
  startsAt: "2027-01-01T13:00:00.000Z",
  registrationOpens: null,
  registrationCloses: null,
  eventRemaining: 20,
  ticketRemaining: [10, 10],
};

describe("registration availability", () => {
  it("opens at the exact opening timestamp", () => {
    expect(
      registrationAvailability({
        ...base,
        registrationOpens: now,
      }).canRegister,
    ).toBe(true);
  });

  it("closes at the exact closing timestamp", () => {
    expect(
      registrationAvailability({
        ...base,
        registrationCloses: now,
      }),
    ).toMatchObject({ canRegister: false, reason: "registration-ended" });
  });

  it("closes at event start and when a ticket is deleted or exhausted", () => {
    expect(
      registrationAvailability({ ...base, startsAt: now.toISOString() }).reason,
    ).toBe("event-started");
    expect(
      registrationAvailability({ ...base, ticketRemaining: [0, 0] }).reason,
    ).toBe("sold-out");
    expect(
      registrationAvailability({ ...base, ticketRemaining: [0] }).remainingSeats,
    ).toBe(0);
  });

  it("honors publication, cancellation, manual closure and event capacity", () => {
    expect(registrationAvailability({ ...base, published: false }).reason).toBe(
      "unpublished",
    );
    expect(registrationAvailability({ ...base, cancelled: true }).reason).toBe(
      "cancelled",
    );
    expect(registrationAvailability({ ...base, manuallyClosed: true }).reason).toBe(
      "closed",
    );
    expect(
      registrationAvailability({ ...base, eventRemaining: 0 }).reason,
    ).toBe("sold-out");
  });
});
