import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { createTransport, transport } = vi.hoisted(() => {
  const transport = { sendMail: vi.fn(), close: vi.fn() };
  return {
    transport,
    createTransport: vi.fn(() => transport),
  };
});

vi.mock("nodemailer", () => ({ default: { createTransport } }));

import { sendRegistrationConfirmation } from "./email";

const confirmation = {
  to: "attendee@example.test",
  name: "Ada Lovelace",
  eventName: "Snapshot Conference",
  startsAt: new Date("2027-04-12T16:00:00.000Z"),
  timeZone: "Asia/Kolkata",
  venue: "North Hall",
  ticket: "Early bird",
  reference: "EV-12345678",
  confirmationToken: "c".repeat(43),
};

beforeEach(() => {
  vi.stubEnv("SMTP_URL", "smtp://127.0.0.1:2525");
  vi.stubEnv("RESEND_API_KEY", "");
  vi.stubEnv("EMAIL_FROM", "EVENTRA Sandbox <events@example.test>");
  vi.stubEnv("EVENTRA_TEST_EMAIL_TRANSPORT", "0");
  vi.stubEnv("NODE_ENV", "test");
  vi.stubEnv("NEXT_PUBLIC_APP_URL", "https://eventra.example");
  transport.sendMail.mockReset();
  transport.close.mockReset();
  createTransport.mockClear();
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

describe("SMTP transport lifecycle", () => {
  it("closes the SMTP connection after an immediate connection failure", async () => {
    transport.sendMail.mockRejectedValue(new Error("connection refused"));
    await expect(sendRegistrationConfirmation(confirmation)).resolves.toMatchObject({
      status: "failed",
      safeError: "Email provider timed out or was unreachable.",
    });
    expect(createTransport).toHaveBeenCalledOnce();
    expect(transport.close).toHaveBeenCalledOnce();
  });

  it("closes the SMTP connection when the total execution deadline expires", async () => {
    vi.useFakeTimers();
    transport.sendMail.mockImplementation(() => new Promise(() => undefined));
    const sending = sendRegistrationConfirmation(confirmation);
    await vi.advanceTimersByTimeAsync(7_500);
    await expect(sending).resolves.toMatchObject({
      status: "failed",
      safeError: "Email provider timed out or was unreachable.",
    });
    expect(transport.close).toHaveBeenCalledOnce();
  });
});
