import { randomBytes } from "node:crypto";
import { db } from "@/lib/db";
import { withSqliteWriteQueue } from "@/lib/sqlite-write-queue";

export const opaqueTicketTokenPattern = /^[A-Za-z0-9_-]{43}$/;

export function createOpaqueTicketToken() {
  return randomBytes(32).toString("base64url");
}

/**
 * Legacy registrations receive new independent bearer tokens on authorized
 * confirmation-page access. Conditional updates keep retries safe across
 * concurrent requests and multiple application processes.
 */
export async function ensureTicketAccessTokens(registrationId: string) {
  return withSqliteWriteQueue("database", async () => {
    for (let attempt = 0; attempt < 5; attempt += 1) {
      const current = await db.registration.findUnique({
        where: { id: registrationId },
        select: { verificationToken: true, ticketDownloadToken: true },
      });
      if (!current) return null;
      if (current.verificationToken && current.ticketDownloadToken)
        return current as {
          verificationToken: string;
          ticketDownloadToken: string;
        };

      const next = {
        verificationToken:
          current.verificationToken ?? createOpaqueTicketToken(),
        ticketDownloadToken:
          current.ticketDownloadToken ?? createOpaqueTicketToken(),
      };
      const updated = await db.registration.updateMany({
        where: {
          id: registrationId,
          verificationToken: current.verificationToken,
          ticketDownloadToken: current.ticketDownloadToken,
        },
        data: next,
      });
      if (updated.count) return next;
    }
    throw new Error("Ticket access tokens could not be initialized.");
  });
}
