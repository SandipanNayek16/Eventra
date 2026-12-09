import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import ConfirmationMotion from "@/components/ConfirmationMotion";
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
        <h1>See you there, {registration.fullName.split(" ")[0]}.</h1>
        <p>
          Your place at <strong>{registration.event.name}</strong> is confirmed.
          We’ve saved a {registration.ticket.name} for you.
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
