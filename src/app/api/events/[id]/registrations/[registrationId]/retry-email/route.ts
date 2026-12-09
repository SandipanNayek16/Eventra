import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getOrganization, hasValidOrigin } from "@/lib/session";
import { deliverRegistrationEmail } from "@/lib/email-lifecycle";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string; registrationId: string }> },
) {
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
    },
    select: { id: true, emailStatus: true, emailAttemptCount: true },
  });
  if (!registration)
    return NextResponse.json(
      { error: "Registration not found." },
      { status: 404 },
    );
  if (["accepted", "delivered"].includes(registration.emailStatus))
    return NextResponse.json(
      { error: "The confirmation email has already been accepted." },
      { status: 409 },
    );
  if (registration.emailAttemptCount >= 5)
    return NextResponse.json(
      { error: "The confirmation email reached its retry limit." },
      { status: 409 },
    );

  const delivery = await deliverRegistrationEmail(registration.id, {
    force: true,
  });
  if (delivery.status === "accepted")
    return NextResponse.json({ status: "accepted" });
  if (delivery.status === "skipped")
    return NextResponse.json(
      { error: "Email sending is not configured in this environment." },
      { status: 503 },
    );
  if (delivery.status === "failed")
    return NextResponse.json(
      { error: "Email delivery failed. You can retry later." },
      { status: 502 },
    );
  return NextResponse.json(
    { error: "This confirmation is already being processed." },
    { status: 409 },
  );
}
