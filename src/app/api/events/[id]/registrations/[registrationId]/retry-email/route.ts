import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getOrganization, hasValidOrigin } from "@/lib/session";
import { sendRegistrationConfirmation } from "@/lib/email";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string; registrationId: string }> },
) {
  const maxAttempts = 5;
  if (!hasValidOrigin(request))
    return NextResponse.json(
      { error: "Request origin is not allowed." },
      { status: 403 },
    );
  const organization = await getOrganization();
  if (!organization)
    return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  const { id, registrationId } = await params;
  const registration = await db.registration.findFirst({
    where: {
      id: registrationId,
      eventId: id,
      event: { organizationId: organization.id },
      emailStatus: "failed",
      emailAttemptCount: { lt: maxAttempts },
    },
    include: {
      event: {
        select: { name: true, startsAt: true, timeZone: true, venue: true },
      },
      ticket: { select: { name: true } },
    },
  });
  if (!registration)
    return NextResponse.json(
      { error: "A failed confirmation email was not found." },
      { status: 404 },
    );
  const claimed = await db.registration.updateMany({
    where: {
      id: registration.id,
      emailStatus: "failed",
      emailAttemptCount: { lt: maxAttempts },
    },
    data: {
      emailStatus: "sending",
      emailAttemptCount: { increment: 1 },
      emailLastAttemptAt: new Date(),
      emailLastError: null,
    },
  });
  if (!claimed.count)
    return NextResponse.json(
      { error: "This email is already being retried or has been sent." },
      { status: 409 },
    );
  const sent = await sendRegistrationConfirmation({
    to: registration.email,
    name: registration.fullName,
    eventName: registration.event.name,
    startsAt: registration.event.startsAt,
    timeZone: registration.event.timeZone,
    venue: registration.event.venue,
    ticket: registration.ticket.name,
    publicId: registration.publicId,
  });
  await db.registration.update({
    where: { id: registration.id },
    data: {
      emailStatus: sent ? "sent" : "failed",
      emailLastError: sent ? null : "Email provider delivery failed.",
    },
  });
  return sent
    ? NextResponse.json({ status: "sent" })
    : NextResponse.json(
        { error: "Email delivery failed. You can retry later." },
        { status: 502 },
      );
}
