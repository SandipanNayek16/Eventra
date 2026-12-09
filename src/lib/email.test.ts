import { afterEach, describe, expect, it, vi } from "vitest";
import { sendRegistrationConfirmation } from "./email";

const confirmation = {
  to: "attendee@example.test",
  name: "Ada Lovelace",
  eventName: "Snapshot Conference",
  startsAt: new Date("2027-04-12T16:00:00.000Z"),
  timeZone: "Asia/Kolkata",
  venue: "North Hall",
  ticket: "Early bird",
  publicId: "EV-12345678",
};

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("registration confirmation transport", () => {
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
    expect(firstHeaders.get("Idempotency-Key")).toBe(
      "eventra-registration-EV-12345678",
    );
    expect(secondHeaders.get("Idempotency-Key")).toBe(
      firstHeaders.get("Idempotency-Key"),
    );
    const payload = JSON.parse(String(fetchMock.mock.calls[0][1]?.body));
    expect(payload.to).toEqual([confirmation.to]);
    expect(payload.html).toContain("Snapshot Conference");
    expect(payload.html).toContain("Early bird");
    expect(fetchMock.mock.calls[0][1]?.signal).toBeInstanceOf(AbortSignal);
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
