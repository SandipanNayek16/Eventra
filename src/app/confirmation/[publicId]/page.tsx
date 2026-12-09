import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import ConfirmationMotion from "@/components/ConfirmationMotion";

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
          timeZone: true,
          venue: true,
        },
      },
      ticket: { select: { name: true } },
    },
  });
  if (!registration) notFound();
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
          Your place at <strong>{registration.event.name}</strong> is confirmed.
          We’ve saved a {registration.ticket.name} for you.
        </p>
        <p className="help" role="status" aria-live="polite">
          {emailMessage}
        </p>
        <p>
          {new Intl.DateTimeFormat("en", {
            dateStyle: "full",
            timeStyle: "short",
            timeZone: registration.event.timeZone,
          }).format(registration.event.startsAt)}
          {registration.event.venue ? ` · ${registration.event.venue}` : ""}
        </p>
        <div className="registration-id">{registration.publicId}</div>
        <p className="help">Keep this registration ID for your records.</p>
        <Link
          href={`/event/${registration.event.slug}`}
          className="button-secondary"
        >
          Return to event
        </Link>
      </ConfirmationMotion>
    </main>
  );
}
