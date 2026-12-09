import { db } from "@/lib/db";
import { sendRegistrationConfirmation } from "@/lib/email";
import { withSqliteWriteQueue } from "@/lib/sqlite-write-queue";

const maxAttempts = 5;
const leaseMilliseconds = 90_000;
const hasEmailProvider = () =>
  Boolean(process.env.RESEND_API_KEY && process.env.EMAIL_FROM);

export type RegistrationEmailState =
  | "pending"
  | "sending"
  | "accepted"
  | "delivered"
  | "failed"
  | "skipped";

export async function deliverRegistrationEmail(
  registrationId: string,
  { force = false }: { force?: boolean } = {},
) {
  const configured = hasEmailProvider();
  const now = new Date();

  if (!configured) {
    const status = process.env.NODE_ENV === "production" ? "failed" : "skipped";
    const safeError =
      status === "failed" ? "Email provider is not configured." : null;
    try {
      await withSqliteWriteQueue("database", () =>
        db.registration.updateMany({
          where: {
            id: registrationId,
            emailStatus: { in: ["pending", "failed"] },
            emailAttemptCount: { lt: maxAttempts },
          },
          data: {
            emailStatus: status,
            emailLastError: safeError,
            emailNextRetryAt: null,
            emailLeaseExpiresAt: null,
          },
        }),
      );
    } catch {
      console.error("Could not persist unconfigured email status.");
    }
    return { status, safeError } as const;
  }

  const leaseExpiresAt = new Date(now.getTime() + leaseMilliseconds);
  const eligibility = force
    ? [
        { emailStatus: "pending" },
        { emailStatus: "failed" },
        { emailStatus: "skipped" },
        { emailStatus: "sending", emailLeaseExpiresAt: { lte: now } },
      ]
    : [
        { emailStatus: "pending" },
        {
          emailStatus: "failed",
          OR: [
            { emailNextRetryAt: null },
            { emailNextRetryAt: { lte: now } },
          ],
        },
        { emailStatus: "skipped" },
        { emailStatus: "sending", emailLeaseExpiresAt: { lte: now } },
      ];
  let claimed = 0;
  try {
    const result = await withSqliteWriteQueue("database", () =>
      db.registration.updateMany({
        where: {
          id: registrationId,
          emailAttemptCount: { lt: maxAttempts },
          OR: eligibility,
        },
        data: {
          emailStatus: "sending",
          emailAttemptCount: { increment: 1 },
          emailLastAttemptAt: now,
          emailLastError: null,
          emailNextRetryAt: null,
          emailLeaseExpiresAt: leaseExpiresAt,
        },
      }),
    );
    claimed = result.count;
  } catch {
    console.error("Could not claim registration confirmation email.");
    return { status: "pending" as const, safeError: null };
  }
  if (!claimed) {
    const current = await db.registration.findUnique({
      where: { id: registrationId },
      select: { emailStatus: true, emailLastError: true },
    });
    return {
      status: (current?.emailStatus ?? "pending") as RegistrationEmailState,
      safeError: current?.emailLastError ?? null,
    };
  }

  const registration = await db.registration.findUnique({
    where: { id: registrationId },
    include: {
      event: {
        select: { name: true, startsAt: true, venue: true, timeZone: true },
      },
      ticket: { select: { name: true } },
    },
  });
  if (!registration) return { status: "failed" as const, safeError: "Registration no longer exists." };

  const outcome = await sendRegistrationConfirmation({
    to: registration.email,
    name: registration.fullName,
    eventName: registration.event.name,
    startsAt: registration.event.startsAt,
    timeZone: registration.event.timeZone,
    venue: registration.event.venue,
    ticket: registration.ticket.name,
    publicId: registration.publicId,
  });
  const status = outcome.status;
  const safeError = outcome.status === "failed" ? outcome.safeError : null;
  const attempts = registration.emailAttemptCount;
  const delayMinutes = Math.min(12 * 60, 2 ** Math.max(0, attempts - 1));
  try {
    await withSqliteWriteQueue("database", () =>
      db.registration.updateMany({
        where: {
          id: registration.id,
          emailStatus: "sending",
          emailLeaseExpiresAt: leaseExpiresAt,
        },
        data: {
          emailStatus: status,
          emailProviderMessageId:
            outcome.status === "accepted"
              ? outcome.providerMessageId
              : undefined,
          emailLastError: safeError,
          emailNextRetryAt:
            status === "failed" && attempts < maxAttempts
              ? new Date(Date.now() + delayMinutes * 60_000)
              : null,
          emailLeaseExpiresAt: null,
        },
      }),
    );
  } catch {
    // The registration is already committed; email-state storage must not undo it.
    console.error("Could not persist registration email result.");
    return { status: "pending" as const, safeError: null };
  }
  return { status, safeError } as const;
}

export async function recoverRegistrationEmails(limit = 50) {
  if (!hasEmailProvider()) return { scanned: 0, accepted: 0, failed: 0 };
  const now = new Date();
  await withSqliteWriteQueue("database", () =>
    db.registration.updateMany({
      where: {
        emailStatus: "sending",
        emailLeaseExpiresAt: { lte: now },
        emailAttemptCount: { gte: maxAttempts },
      },
      data: {
        emailStatus: "failed",
        emailLastError: "Email delivery retry limit reached.",
        emailNextRetryAt: null,
        emailLeaseExpiresAt: null,
      },
    }),
  );
  const registrations = await db.registration.findMany({
    where: {
      emailAttemptCount: { lt: maxAttempts },
      OR: [
        { emailStatus: "pending" },
        {
          emailStatus: "failed",
          OR: [
            { emailNextRetryAt: null },
            { emailNextRetryAt: { lte: now } },
          ],
        },
        { emailStatus: "skipped" },
        { emailStatus: "sending", emailLeaseExpiresAt: { lte: now } },
      ],
    },
    orderBy: { createdAt: "asc" },
    take: Math.max(1, Math.min(100, limit)),
    select: { id: true },
  });
  let accepted = 0;
  let failed = 0;
  for (const registration of registrations) {
    const result = await deliverRegistrationEmail(registration.id);
    if (result.status === "accepted") accepted += 1;
    if (result.status === "failed") failed += 1;
  }
  return { scanned: registrations.length, accepted, failed };
}
