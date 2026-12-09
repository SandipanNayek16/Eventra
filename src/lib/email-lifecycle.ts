import { db } from "@/lib/db";
import { sendRegistrationConfirmation } from "@/lib/email";
import { withSqliteWriteQueue } from "@/lib/sqlite-write-queue";
import { registrationPresentationSchema } from "@/lib/publication";

const maxAttempts = 5;
const leaseMilliseconds = 90_000;
const hasEmailProvider = () =>
  Boolean((process.env.RESEND_API_KEY || process.env.SMTP_URL) && process.env.EMAIL_FROM);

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
      event: { select: { name: true, slug: true, startsAt: true, endsAt: true, venue: true, timeZone: true, organizerName: true, organizerEmail: true, organizerPhone: true, publishedRevision: true } },
      ticket: { select: { name: true } },
    },
  });
  if (!registration) return { status: "failed" as const, safeError: "Registration no longer exists." };

  const storedPresentation = registrationPresentationSchema.safeParse(
    registration.presentationSnapshot,
  );
  const presentation = storedPresentation.success
    ? storedPresentation.data
    : {
        eventName: registration.event.name,
        eventSlug: registration.event.slug,
        publishedRevision: registration.event.publishedRevision ?? 1,
        startsAt: registration.event.startsAt.toISOString(),
        endsAt: registration.event.endsAt.toISOString(),
        timeZone: registration.event.timeZone,
        venue: registration.event.venue,
        bannerUrl: null,
        organizerName: registration.event.organizerName,
        organizerEmail: registration.event.organizerEmail,
        organizerPhone: registration.event.organizerPhone,
        ticketName: registration.ticket.name,
      };

  const outcome = await sendRegistrationConfirmation({
    to: registration.email,
    name: registration.fullName,
    eventName: presentation.eventName,
    startsAt: new Date(presentation.startsAt),
    timeZone: presentation.timeZone,
    venue: presentation.venue,
    ticket: presentation.ticketName,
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

export async function recoverRegistrationEmails(limit = 3) {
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
    take: Math.max(1, Math.min(3, limit)),
    select: { id: true },
  });
  const outcomes = await Promise.all(
    registrations.map((registration) =>
      deliverRegistrationEmail(registration.id),
    ),
  );
  const accepted = outcomes.filter((result) => result.status === "accepted").length;
  const failed = outcomes.filter((result) => result.status === "failed").length;
  return { scanned: registrations.length, accepted, failed };
}
