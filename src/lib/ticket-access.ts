import { randomBytes } from "node:crypto";
import { db } from "@/lib/db";
import { withSqliteWriteQueue } from "@/lib/sqlite-write-queue";

export const opaqueTicketTokenPattern = /^[A-Za-z0-9_-]{43}$/;

export function createOpaqueTicketToken() {
  return randomBytes(32).toString("base64url");
}

/**
 * Historical registrations receive separate private confirmation, QR and
 * download credentials on an authorized recovery path. Conditional updates
 * keep retries safe across concurrent requests and application processes.
 */
export async function ensureTicketAccessTokens(registrationId: string) {
  return withSqliteWriteQueue("database", async () => {
    for (let attempt = 0; attempt < 5; attempt += 1) {
      const current = await db.registration.findUnique({
        where: { id: registrationId },
        select: {
          confirmationToken: true,
          verificationToken: true,
          ticketDownloadToken: true,
        },
      });
      if (!current) return null;
      if (
        current.confirmationToken &&
        current.verificationToken &&
        current.ticketDownloadToken
      )
        return current as {
          confirmationToken: string;
          verificationToken: string;
          ticketDownloadToken: string;
        };

      const next = {
        confirmationToken:
          current.confirmationToken ?? createOpaqueTicketToken(),
        verificationToken:
          current.verificationToken ?? createOpaqueTicketToken(),
        ticketDownloadToken:
          current.ticketDownloadToken ?? createOpaqueTicketToken(),
      };
      const updated = await db.registration.updateMany({
        where: {
          id: registrationId,
          confirmationToken: current.confirmationToken,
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
