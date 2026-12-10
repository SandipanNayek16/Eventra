import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getOrganization, hasValidOrigin } from "@/lib/session";
import { deliverRegistrationEmail } from "@/lib/email-lifecycle";
import { z } from "zod";

const paramsSchema = z.object({
  id: z.string().cuid(),
  registrationId: z.string().cuid(),
});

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
  const parsedParams = paramsSchema.safeParse(await params);
  if (!parsedParams.success)
    return NextResponse.json({ error: "Registration not found." }, { status: 404 });
  const { id, registrationId } = parsedParams.data;
  const registration = await db.registration.findFirst({
    where: {
      id: registrationId,
      eventId: id,
      event: { organizationId: organization.id },
    },
    select: {
      id: true,
      emailStatus: true,
      emailAttemptCount: true,
      confirmationToken: true,
    },
  });
  if (!registration)
    return NextResponse.json(
      { error: "Registration not found." },
      { status: 404 },
    );
  const needsSecureLink = !registration.confirmationToken;
  const legacyEmailHasNoSecureLink =
    needsSecureLink && ["accepted", "delivered"].includes(registration.emailStatus);
  if (
    ["accepted", "delivered"].includes(registration.emailStatus) &&
    !legacyEmailHasNoSecureLink
  )
    return NextResponse.json(
      { error: "The confirmation email has already been accepted." },
      { status: 409 },
    );
  if (registration.emailAttemptCount >= 5 && !legacyEmailHasNoSecureLink)
    return NextResponse.json(
      { error: "The confirmation email reached its retry limit." },
      { status: 409 },
    );

  const delivery = await deliverRegistrationEmail(registration.id, {
    force: true,
    allowLegacyLinkResend: legacyEmailHasNoSecureLink,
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
