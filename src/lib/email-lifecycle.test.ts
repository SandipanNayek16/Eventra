import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { db, send, ensureTokens } = vi.hoisted(() => ({
  db: {
    registration: {
      updateMany: vi.fn(),
      findUnique: vi.fn(),
      findMany: vi.fn(),
    },
  },
  send: vi.fn(),
  ensureTokens: vi.fn(),
}));

vi.mock("@/lib/db", () => ({ db }));
vi.mock("./email", () => ({ sendRegistrationConfirmation: send }));
vi.mock("./ticket-access", () => ({ ensureTicketAccessTokens: ensureTokens }));
vi.mock("./sqlite-write-queue", () => ({
  withSqliteWriteQueue: async (_key: string, operation: () => Promise<unknown>) => operation(),
}));

import { deliverRegistrationEmail, recoverRegistrationEmails } from "./email-lifecycle";

const registration = {
  id: "registration-1",
  email: "attendee@example.test",
  fullName: "Ada Lovelace",
  reference: "EV-00000000-0000-4000-8000-000000000000",
  confirmationToken: "c".repeat(43),
  ticketId: "ticket-1",
  presentationSnapshot: null,
  emailAttemptCount: 1,
  event: {
    slug: "field-notes",
    publishedRevision: 1,
    publishedEventConfig: {
      name: "Field Notes",
      description: "",
      category: "Community",
      venue: "North Hall",
      mode: "In person",
      organizerName: "North Studio",
      organizerEmail: "host@example.test",
      organizerPhone: "",
      organizationName: "North Studio",
      organizationLogoUrl: null,
      startsAt: "2027-05-10T15:00:00.000Z",
      endsAt: "2027-05-10T18:00:00.000Z",
      timeZone: "Asia/Kolkata",
      registrationOpens: null,
      registrationCloses: null,
      bannerUrl: null,
      logoUrl: null,
      themeColor: "#b8fc68",
      pageConfig: {},
      formConfig: [],
      tickets: [{ id: "ticket-1", name: "General" }],
    },
  },
};

beforeEach(() => {
  vi.stubEnv("SMTP_URL", "smtp://127.0.0.1:2525");
  vi.stubEnv("EMAIL_FROM", "EVENTRA Sandbox <events@example.test>");
  vi.stubEnv("RESEND_API_KEY", "");
  db.registration.updateMany.mockReset().mockResolvedValue({ count: 1 });
  db.registration.findUnique.mockReset().mockResolvedValue(registration);
  db.registration.findMany.mockReset().mockResolvedValue([{ id: registration.id }]);
  send.mockReset().mockResolvedValue({ status: "accepted", providerMessageId: "smtp-id" });
  ensureTokens.mockReset().mockResolvedValue({
    confirmationToken: registration.confirmationToken,
    verificationToken: "v".repeat(43),
    ticketDownloadToken: "d".repeat(43),
  });
});

afterEach(() => vi.unstubAllEnvs());

describe("registration email lifecycle", () => {
  it("recovers a pending message using the immutable registration details", async () => {
    const result = await recoverRegistrationEmails();
    expect(result).toEqual({ scanned: 1, accepted: 1, failed: 0 });
    expect(send).toHaveBeenCalledWith(expect.objectContaining({
      to: "attendee@example.test",
      name: "Ada Lovelace",
      eventName: "Field Notes",
      ticket: "General",
      confirmationToken: registration.confirmationToken,
    }));
    expect(db.registration.updateMany).toHaveBeenCalledTimes(3);
  });

  it("claims an expired sending lease and increments its attempt count once", async () => {
    await deliverRegistrationEmail(registration.id);
    const claim = db.registration.updateMany.mock.calls[0][0];
    expect(claim.where.AND[1].OR).toContainEqual(expect.objectContaining({
      emailStatus: "sending",
      emailLeaseExpiresAt: { lte: expect.any(Date) },
    }));
    expect(claim.data.emailAttemptCount).toEqual({ increment: 1 });
    expect(send).toHaveBeenCalledOnce();
  });

  it("does not replace malformed saved registration details with draft event data", async () => {
    db.registration.findUnique.mockResolvedValueOnce({
      ...registration,
      presentationSnapshot: { eventName: "Malformed stored snapshot" },
      event: {
        ...registration.event,
        publishedEventConfig: {
          ...registration.event.publishedEventConfig,
          name: "Private draft title",
        },
      },
    });
    const result = await deliverRegistrationEmail(registration.id);
    expect(result).toMatchObject({ status: "failed" });
    expect(send).not.toHaveBeenCalled();
    expect(db.registration.updateMany).toHaveBeenLastCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ emailStatus: "failed" }),
      }),
    );
  });

  it("does not send a duplicate when another worker already owns the lease", async () => {
    let finishSend!: (result: { status: "accepted"; providerMessageId: string }) => void;
    send.mockImplementation(() => new Promise((resolve) => { finishSend = resolve; }));
    db.registration.updateMany
      .mockResolvedValueOnce({ count: 1 })
      .mockResolvedValueOnce({ count: 0 })
      .mockResolvedValueOnce({ count: 1 });
    db.registration.findUnique
      .mockResolvedValueOnce(registration)
      .mockResolvedValueOnce({ emailStatus: "sending", emailLastError: null });

    const first = deliverRegistrationEmail(registration.id);
    await vi.waitFor(() => expect(send).toHaveBeenCalledOnce());
    const second = await deliverRegistrationEmail(registration.id);
    expect(second.status).toBe("sending");
    expect(send).toHaveBeenCalledOnce();
    finishSend({ status: "accepted", providerMessageId: "smtp-id" });
    await expect(first).resolves.toMatchObject({ status: "accepted" });
  });
});
