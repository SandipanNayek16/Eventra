import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { sendRegistrationConfirmation, withEmailDeadline } from "./email";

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

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_APP_URL", "https://eventra.example");
});

describe("registration confirmation transport", () => {
  it("bounds the total transport operation and runs timeout cleanup", async () => {
    const cleanup = vi.fn();
    await expect(
      withEmailDeadline(new Promise<never>(() => undefined), 5, cleanup),
    ).rejects.toThrow("Email execution deadline exceeded.");
    expect(cleanup).toHaveBeenCalledOnce();
  });

  it("rejects malformed SMTP transport configuration safely", async () => {
    vi.stubEnv("RESEND_API_KEY", "");
    vi.stubEnv("SMTP_URL", "file:///etc/passwd");
    vi.stubEnv("EMAIL_FROM", "EVENTRA <events@example.test>");
    vi.stubEnv("EVENTRA_TEST_EMAIL_TRANSPORT", "0");
    await expect(sendRegistrationConfirmation(confirmation)).resolves.toEqual({
      status: "failed",
      safeError: "Email sandbox configuration is invalid.",
    });
  });

  it("records a safe failure when the email provider rejects a send", async () => {
    vi.stubEnv("RESEND_API_KEY", "re_test_key");
    vi.stubEnv("EMAIL_FROM", "EVENTRA <events@example.test>");
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "https://eventra.example");
    vi.stubEnv("EVENTRA_TEST_EMAIL_TRANSPORT", "0");
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("rejected", { status: 503 })));
    await expect(sendRegistrationConfirmation(confirmation)).resolves.toEqual({
      status: "failed",
      safeError: "Email provider returned HTTP 503.",
    });
  });

  it("uses a stable Resend idempotency key and accepted state", async () => {
    vi.stubEnv("RESEND_API_KEY", "re_test_key");
    vi.stubEnv("EMAIL_FROM", "EVENTRA <events@example.test>");
    vi.stubEnv("EVENTRA_TEST_EMAIL_TRANSPORT", "0");
    const fetchMock = vi.fn().mockImplementation(() =>
      Promise.resolve(new Response(JSON.stringify({ id: "resend-message-1" }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      })),
    );
    vi.stubGlobal("fetch", fetchMock);

    const first = await sendRegistrationConfirmation(confirmation);
    const second = await sendRegistrationConfirmation(confirmation);
    expect(first).toEqual({
      status: "accepted",
      providerMessageId: "resend-message-1",
    });
    expect(second.status).toBe("accepted");
    const firstHeaders = new Headers(fetchMock.mock.calls[0][1]?.headers);
    const secondHeaders = new Headers(fetchMock.mock.calls[1][1]?.headers);
    expect(firstHeaders.get("Idempotency-Key")).toMatch(/^eventra-registration-[a-f0-9]{64}$/);
    expect(secondHeaders.get("Idempotency-Key")).toBe(
      firstHeaders.get("Idempotency-Key"),
    );
    const payload = JSON.parse(String(fetchMock.mock.calls[0][1]?.body));
    expect(payload.to).toEqual([confirmation.to]);
    expect(payload.html).toContain("Snapshot Conference");
    expect(payload.html).toContain("Early bird");
    expect(payload.html).toContain(
      "https://eventra.example/confirmation/" + confirmation.confirmationToken,
    );
    expect(fetchMock.mock.calls[0][1]?.signal).toBeInstanceOf(AbortSignal);
  });

  it("changes the email idempotency key when a legacy confirmation token is rotated", async () => {
    vi.stubEnv("RESEND_API_KEY", "re_test_key");
    vi.stubEnv("EMAIL_FROM", "EVENTRA <events@example.test>");
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "https://eventra.example");
    vi.stubEnv("EVENTRA_TEST_EMAIL_TRANSPORT", "0");
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ id: "resend-message-1" }), { status: 200 }),
    );
    vi.stubGlobal("fetch", fetchMock);
    await sendRegistrationConfirmation(confirmation);
    await sendRegistrationConfirmation({
      ...confirmation,
      confirmationToken: "d".repeat(43),
    });
    const first = new Headers(fetchMock.mock.calls[0][1]?.headers).get("Idempotency-Key");
    const second = new Headers(fetchMock.mock.calls[1][1]?.headers).get("Idempotency-Key");
    expect(first).not.toBe(second);
  });

  it("does not report delivery when credentials are absent", async () => {
    vi.stubEnv("RESEND_API_KEY", "");
    vi.stubEnv("EMAIL_FROM", "");
    vi.stubEnv("EVENTRA_TEST_EMAIL_TRANSPORT", "0");
    await expect(sendRegistrationConfirmation(confirmation)).resolves.toEqual({
      status: "skipped",
    });
  });
});
