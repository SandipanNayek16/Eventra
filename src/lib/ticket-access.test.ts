import { beforeEach, describe, expect, it, vi } from "vitest";

const { db } = vi.hoisted(() => ({
  db: {
    registration: {
      findUnique: vi.fn(),
      updateMany: vi.fn(),
    },
  },
}));

vi.mock("@/lib/db", () => ({ db }));
vi.mock("@/lib/sqlite-write-queue", () => ({
  withSqliteWriteQueue: async (_key: string, operation: () => Promise<unknown>) =>
    operation(),
}));

import { ensureTicketAccessTokens } from "./ticket-access";

beforeEach(() => {
  db.registration.findUnique.mockReset();
  db.registration.updateMany.mockReset();
});

describe("registration access credentials", () => {
  it("creates three distinct opaque credentials for a historical registration", async () => {
    db.registration.findUnique.mockResolvedValue({
      confirmationToken: null,
      verificationToken: null,
      ticketDownloadToken: null,
    });
    db.registration.updateMany.mockResolvedValue({ count: 1 });

    const credentials = await ensureTicketAccessTokens("historical-registration");

    expect(credentials).not.toBeNull();
    expect(credentials?.confirmationToken).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(credentials?.verificationToken).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(credentials?.ticketDownloadToken).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(new Set(Object.values(credentials ?? {})).size).toBe(3);
    expect(db.registration.updateMany).toHaveBeenCalledOnce();
  });

  it("preserves existing independent ticket credentials while adding a historical confirmation token", async () => {
    db.registration.findUnique.mockResolvedValue({
      confirmationToken: null,
      verificationToken: "v".repeat(43),
      ticketDownloadToken: "d".repeat(43),
    });
    db.registration.updateMany.mockResolvedValue({ count: 1 });

    const credentials = await ensureTicketAccessTokens("historical-registration");

    expect(credentials?.confirmationToken).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(credentials?.confirmationToken).not.toBe("v".repeat(43));
    expect(credentials?.confirmationToken).not.toBe("d".repeat(43));
    expect(credentials?.verificationToken).toBe("v".repeat(43));
    expect(credentials?.ticketDownloadToken).toBe("d".repeat(43));
  });
});
