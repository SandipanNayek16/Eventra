import Link from "@/components/AppLink";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import ConfirmationMotion from "@/components/ConfirmationMotion";
import {
  createRegistrationPresentation,
  resolveRegistrationPresentation,
} from "@/lib/publication";
import { ticketQrDataUrl } from "@/lib/ticket";
import { ensureTicketAccessTokens } from "@/lib/ticket-access";
import TicketActions from "@/components/TicketActions";
import { TicketExperience } from "@/components/CreativeEffects";
import EventraMark from "@/components/EventraMark";
import Image from "next/image";

export const metadata: Metadata = {
  title: "Registration status | Eventra",
  robots: { index: false, follow: false, noarchive: true },
};

export default async function Confirmation({
  params,
}: {
  params: Promise<{ publicId: string }>;
}) {
  const { publicId: confirmationToken } = await params;
  const registration = await db.registration.findUnique({
    where: { confirmationToken },
    include: {
      event: {
        select: {
          name: true,
          slug: true,
          startsAt: true,
          endsAt: true,
          timeZone: true,
          venue: true,
          organizerName: true,
          organizerEmail: true,
          organizerPhone: true,
          publishedRevision: true,
          publishedEventConfig: true,
          isCancelled: true,
        },
      },
    },
  });
  if (!registration) notFound();
  const legacyPresentation = createRegistrationPresentation(
    registration.event.publishedEventConfig,
    registration.event.slug,
    registration.ticketId,
    registration.event.publishedRevision ?? 1,
  );
  const resolved = resolveRegistrationPresentation(
    registration.presentationSnapshot,
    legacyPresentation,
  );
  if (!resolved.ok) {
    return (
      <main className="app-shell">
        <section className="confirmation-error" role="alert">
          <span className="mono">EVENTRA / REGISTRATION RECORD</span>
          <h1>We can’t read this registration.</h1>
          <p>
            The saved event details are incomplete. Your registration record is
            preserved, but a ticket cannot be generated from inconsistent details.
            Contact the event organizer with your registration reference.
          </p>
          <div className="registration-id">{registration.publicId}</div>
        </section>
      </main>
    );
  }
  const presentation = resolved.data;
  let downloadToken: string | null = null;
  let verificationToken: string | null = null;
  let qrDataUrl: string | null = null;
  let ticketUnavailableReason: string | null = null;
  try {
    const secrets = await ensureTicketAccessTokens(registration.id);
    if (!secrets) throw new Error("Ticket access is unavailable.");
    downloadToken = secrets.ticketDownloadToken;
    verificationToken = secrets.verificationToken;
    qrDataUrl = await ticketQrDataUrl(secrets.verificationToken);
  } catch (error) {
    ticketUnavailableReason =
      error instanceof Error
        ? error.message
        : "The local ticket configuration could not be verified.";
  }
  const emailMessage = registration.event.isCancelled
    ? "This event was cancelled. Your saved registration remains available, but the ticket is not valid for admission."
    : registration.emailStatus === "accepted"
      ? "Your confirmation email was accepted by the email provider. Delivery is not confirmed yet."
      : registration.emailStatus === "delivered"
        ? "Your confirmation email was delivered."
        : registration.emailStatus === "failed"
          ? "Your registration is confirmed. The confirmation email is temporarily unavailable. Keep your registration ID below."
          : registration.emailStatus === "skipped"
            ? "Your registration is confirmed. Email is not configured in this development environment, so no email was sent."
            : "Your registration is confirmed. The confirmation email is pending processing.";
  return (
    <main className="app-shell">
      <header className="app-nav">
        <Link href="/" className="brand">
          <EventraMark /> eventra
          <span className="lime">.</span>
        </Link>
        <span className="mono">{registration.event.isCancelled ? "REGISTRATION STATUS" : "YOU’RE ON THE LIST"}</span>
      </header>
      {registration.event.isCancelled ? (
        <section className="confirmation cancellation-state" aria-labelledby="confirmation-heading">
        <span className="mono">EVENT / CANCELLED</span>
        <h1 id="confirmation-heading">This event has been cancelled.</h1>
        <p>
          Your saved registration for <strong>{presentation.eventName}</strong> remains available, but this ticket is not valid for admission.
        </p>
        <p className="help" role="status" aria-live="polite">{emailMessage}</p>
        <p>
          {new Intl.DateTimeFormat("en", {
            dateStyle: "full",
            timeStyle: "short",
            timeZone: presentation.timeZone,
          }).format(new Date(presentation.startsAt))}
          {presentation.venue ? ` · ${presentation.venue}` : ""}
        </p>
        <div className="registration-id">{registration.publicId}</div>
        <p className="help">Keep this registration reference for your records.</p>
        <section className="confirmation-ticket-preview" aria-labelledby="ticket-heading">
          <div className="ticket-preview-copy">
            <span className="mono">EVENTRA / ADMISSION PASS</span>
            <h2 id="ticket-heading">Cancelled · not valid for admission.</h2>
            <p>{presentation.ticketName} · {presentation.eventName}</p>
            <p className="ticket-preview-reference">{registration.publicId}</p>
            <TicketActions
              reference={registration.publicId}
              downloadToken={downloadToken}
              unavailableReason={ticketUnavailableReason}
            />
          </div>
          {qrDataUrl && <Image className="ticket-preview-qr" src={qrDataUrl} width={144} height={144} alt="Ticket verification QR code; this ticket is cancelled" data-verification-token={verificationToken ?? undefined} unoptimized />}
        </section>
        <Link href={`/event/${presentation.eventSlug}`} className="button-secondary">
          Return to event
        </Link>
        </section>
      ) : <ConfirmationMotion>
        <div className="brand-mark">✓</div>
        <span className="mono">
          {resolved.legacy ? "HISTORICAL REGISTRATION" : "YOU’RE IN"}
        </span>
        <h1>
          {resolved.legacy
              ? "Your historical registration."
              : "Your place is confirmed."}
        </h1>
        <p>
          <>Your place at <strong>{presentation.eventName}</strong> is confirmed. We’ve saved a {presentation.ticketName} for you.</>
        </p>
        {resolved.legacy && (
          <p className="help" role="status">
            This record uses the event’s preserved published details from before registration snapshots were introduced.
          </p>
        )}
        <p className="help" role="status" aria-live="polite">
          {emailMessage}
        </p>
        <p>
          {new Intl.DateTimeFormat("en", {
            dateStyle: "full",
            timeStyle: "short",
            timeZone: presentation.timeZone,
          }).format(new Date(presentation.startsAt))}
          {presentation.venue ? ` · ${presentation.venue}` : ""}
        </p>
        <div className="registration-id">{registration.publicId}</div>
        <p className="help">Keep this registration ID for your records.</p>
        <section className="confirmation-ticket-preview ticket-foil" data-surface-light aria-labelledby="ticket-heading">
          <span className="surface-light" aria-hidden="true" />
          <div className="ticket-preview-copy">
            <span className="mono">EVENTRA / ADMISSION PASS</span>
            <h2 id="ticket-heading">
              {registration.event.isCancelled
                ? "Cancelled · not valid for admission."
                : "Your ticket is ready."}
            </h2>
            <p>{presentation.ticketName} · {presentation.eventName}</p>
            <p className="ticket-preview-reference">{registration.publicId}</p>
            <TicketActions
              reference={registration.publicId}
              downloadToken={downloadToken}
              unavailableReason={ticketUnavailableReason}
            />
          </div>
          {qrDataUrl && <Image className="ticket-preview-qr" src={qrDataUrl} width={144} height={144} alt="Opaque ticket verification QR code" data-verification-token={verificationToken ?? undefined} unoptimized />}
        </section>
        {!registration.event.isCancelled && <TicketExperience />}
        <Link
          href={`/event/${presentation.eventSlug}`}
          className="button-secondary"
        >
          Return to event
        </Link>
      </ConfirmationMotion>}
    </main>
  );
}
