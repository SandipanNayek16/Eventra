import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import ConfirmationMotion from "@/components/ConfirmationMotion";
import { registrationPresentationSchema } from "@/lib/publication";
import { ticketQrDataUrl } from "@/lib/ticket";
import TicketActions from "@/components/TicketActions";
import Image from "next/image";

export const metadata: Metadata = {
  title: "Registration confirmed | Eventra",
  robots: { index: false, follow: false, noarchive: true },
};

export default async function Confirmation({
  params,
}: {
  params: Promise<{ publicId: string }>;
}) {
  const { publicId } = await params;
  const registration = await db.registration.findUnique({
    where: { publicId },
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
        },
      },
      ticket: { select: { name: true } },
    },
  });
  if (!registration) notFound();
  const qrDataUrl = await ticketQrDataUrl(publicId).catch(() => null);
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
  const emailMessage =
    registration.emailStatus === "accepted"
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
          <span className="brand-mark">e</span> eventra
          <span className="lime">.</span>
        </Link>
        <span className="mono">YOU’RE ON THE LIST</span>
      </header>
      <ConfirmationMotion>
        <div className="brand-mark">✓</div>
        <span className="mono">YOU’RE IN</span>
        <h1>Your place is confirmed.</h1>
        <p>
          Your place at <strong>{presentation.eventName}</strong> is confirmed.
          We’ve saved a {presentation.ticketName} for you.
        </p>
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
        <section className="confirmation-ticket-preview" aria-labelledby="ticket-heading">
          <div className="ticket-preview-copy">
            <span className="mono">EVENTRA / ADMISSION PASS</span>
            <h2 id="ticket-heading">Your ticket is ready.</h2>
            <p>{presentation.ticketName} · {presentation.eventName}</p>
            <p className="ticket-preview-reference">{registration.publicId}</p>
            <TicketActions publicId={registration.publicId} />
          </div>
          {qrDataUrl && <Image className="ticket-preview-qr" src={qrDataUrl} width={144} height={144} alt="Opaque ticket verification QR code" unoptimized />}
        </section>
        <Link
          href={`/event/${presentation.eventSlug}`}
          className="button-secondary"
        >
          Return to event
        </Link>
      </ConfirmationMotion>
    </main>
  );
}
