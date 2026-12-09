import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import {
  migrateLegacyFormConfig,
  registrationFormSchema,
} from "@/lib/validation";
import { consumeTrustedAddressLimit, consumeRateLimit } from "@/lib/rate-limit";
import { validateRegistrationAnswers } from "@/lib/registration-validation";
import { withSqliteWriteQueue } from "@/lib/sqlite-write-queue";
import { deliverRegistrationEmail } from "@/lib/email-lifecycle";
import { createHash } from "node:crypto";

const schema = z
  .object({
    ticketId: z.string().min(1).max(80),
    answers: z
      .record(
        z.string().max(80),
        z.union([
          z.string().max(5000),
          z.number().finite(),
          z.array(z.string().max(80)).max(30),
        ]),
      )
      .refine((answers) => Object.keys(answers).length <= 40, {
        message: "Too many registration fields.",
      }),
  })
  .strict();
export async function POST(
  request: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  const idempotencyKey = request.headers.get("idempotency-key")?.trim() ?? "";
  if (idempotencyKey && !/^[A-Za-z0-9_-]{16,128}$/.test(idempotencyKey))
    return NextResponse.json(
      { error: "Invalid registration request key." },
      { status: 400 },
    );
  const { slug } = await params;
  const body = schema.safeParse(await request.json().catch(() => null));
  if (!body.success)
    return NextResponse.json(
      { error: "Check the registration details." },
      { status: 400 },
    );
  const event = await db.event.findUnique({
    where: { slug },
    include: { tickets: true },
  });
  if (!event)
    return NextResponse.json({ error: "Event not found." }, { status: 404 });
  const requestHash = createHash("sha256")
    .update(
      JSON.stringify({
        ticketId: body.data.ticketId,
        answers: Object.fromEntries(
          Object.entries(body.data.answers).sort(([a], [b]) =>
            a.localeCompare(b),
          ),
        ),
      }),
    )
    .digest("hex");
  const keyHash = idempotencyKey
    ? createHash("sha256").update(idempotencyKey).digest("hex")
    : null;
  const replay = async () => {
    if (!keyHash) return null;
    const prior = await db.registration.findFirst({
      where: { eventId: event.id, idempotencyKeyHash: keyHash },
      select: { publicId: true, createdAt: true, requestHash: true },
    });
    if (!prior) return null;
    if (prior.requestHash !== requestHash)
      return NextResponse.json(
        { error: "This registration request key was already used." },
        { status: 409 },
      );
    return NextResponse.json(
      { registration: { publicId: prior.publicId, createdAt: prior.createdAt } },
      { status: 200 },
    );
  };
  const replayResponse = await replay();
  if (replayResponse) return replayResponse;
  const addressRate = await consumeTrustedAddressLimit(
    `registration:${event.id}`,
    request,
    12,
    10 * 60 * 1000,
  );
  if (!addressRate.allowed)
    return NextResponse.json(
      { error: "Too many registration attempts. Try again later." },
      {
        status: 429,
        headers: { "Retry-After": String(addressRate.retryAfterSeconds) },
      },
    );
  if (!event.isPublished)
    return NextResponse.json({ error: "Event not found." }, { status: 404 });
  if (event.isCancelled)
    return NextResponse.json(
      { error: "This event has been cancelled." },
      { status: 409 },
    );
  const now = new Date();
  if (
    event.isClosed ||
    (event.registrationOpens && now < event.registrationOpens) ||
    (event.registrationCloses && now > event.registrationCloses) ||
    event.startsAt < now
  )
    return NextResponse.json(
      { error: "Registration is currently closed." },
      { status: 409 },
    );
  const fields = registrationFormSchema.safeParse(
    migrateLegacyFormConfig(event.publishedFormConfig ?? event.formConfig),
  );
  if (!fields.success)
    return NextResponse.json(
      { error: "This event form is unavailable." },
      { status: 500 },
    );
  const knownFieldIds = new Set(fields.data.map((field) => field.id));
  if (
    Object.keys(body.data.answers).some(
      (fieldId) => !knownFieldIds.has(fieldId),
    )
  )
    return NextResponse.json(
      { error: "The registration includes an unexpected field." },
      { status: 400 },
    );
  const answerError = validateRegistrationAnswers(
    fields.data,
    body.data.answers,
  );
  if (answerError)
    return NextResponse.json({ error: answerError }, { status: 400 });
  const ticket = event.tickets.find((t) => t.id === body.data.ticketId);
  if (!ticket)
    return NextResponse.json(
      { error: "Select a valid ticket category." },
      { status: 400 },
    );
  const nameValue =
    body.data.answers[
      fields.data.find((field) => field.identityRole === "name")!.id
    ];
  const fullName = typeof nameValue === "string" ? nameValue.trim() : "";
  const emailField = fields.data.find((field) => field.identityRole === "email")!;
  const emailValue = body.data.answers[emailField?.id ?? ""];
  const email =
    typeof emailValue === "string" ? emailValue.trim().toLowerCase() : "";
  const phoneField = fields.data.find((field) => field.identityRole === "phone");
  const phoneValue = body.data.answers[phoneField?.id ?? ""];
  if (!fullName || !email || !z.string().email().safeParse(email).success)
    return NextResponse.json(
      { error: "Name and valid email are required." },
      { status: 400 },
    );
  const emailRate = await consumeRateLimit(
    `registration-email:${event.id}:${email}`,
    6,
    60 * 60 * 1000,
  );
  if (!emailRate.allowed)
    return NextResponse.json(
      { error: "Too many attempts for this attendee email. Try again later." },
      {
        status: 429,
        headers: { "Retry-After": String(emailRate.retryAfterSeconds) },
      },
    );
  const registrationFields = fields.data
    .map((f) => ({ f, value: body.data.answers[f.id] }))
    .filter(
      (x) =>
        x.value !== undefined &&
        x.value !== "" &&
        !(Array.isArray(x.value) && x.value.length === 0),
    );
  try {
    const reservation = await withSqliteWriteQueue("database", () =>
      db.$transaction(async (tx) => {
        if (keyHash) {
          const prior = await tx.registration.findFirst({
            where: { eventId: event.id, idempotencyKeyHash: keyHash },
            select: { publicId: true, createdAt: true, requestHash: true },
          });
          if (prior) {
            if (prior.requestHash !== requestHash)
              throw new Error(
                "This registration request key was already used.",
              );
            return { kind: "replay" as const, registration: prior };
          }
        }
        const eventSeat = await tx.event.updateMany({
          where: {
            id: event.id,
            isPublished: true,
            isClosed: false,
            isCancelled: false,
            startsAt: { gt: now },
            registrationsCount: { lt: tx.event.fields.capacity },
            formVersion: event.formVersion,
            AND: [
              {
                OR: [
                  { registrationOpens: null },
                  { registrationOpens: { lte: now } },
                ],
              },
              {
                OR: [
                  { registrationCloses: null },
                  { registrationCloses: { gt: now } },
                ],
              },
            ],
          },
          data: { registrationsCount: { increment: 1 } },
        });
        if (!eventSeat.count)
          throw new Error("This event has reached its registration limit.");
        const ticketSeat = await tx.ticketCategory.updateMany({
          where: {
            id: ticket.id,
            eventId: event.id,
            sold: { lt: tx.ticketCategory.fields.capacity },
          },
          data: { sold: { increment: 1 } },
        });
        if (!ticketSeat.count) throw new Error("This ticket category is full.");
        const registration = await tx.registration.create({
          data: {
            publicId: `EV-${crypto.randomUUID().toUpperCase()}`,
            eventId: event.id,
            ticketId: ticket.id,
            fullName,
            email,
            phone: typeof phoneValue === "string" ? phoneValue.trim() : "",
            formSnapshot: fields.data,
            idempotencyKeyHash: keyHash,
            requestHash,
            answers: {
              create: registrationFields.map(({ f, value }) => ({
                fieldId: f.id,
                label: f.label,
                value: Array.isArray(value) ? value.join(", ") : String(value),
                valueJson: value,
              })),
            },
          },
          select: {
            id: true,
            publicId: true,
            fullName: true,
            email: true,
            createdAt: true,
            event: {
              select: { name: true, startsAt: true, venue: true, timeZone: true },
            },
            ticket: { select: { name: true } },
          },
        });
        return { kind: "created" as const, registration };
      }),
    );
    if (reservation.kind === "replay")
      return NextResponse.json(
        {
          registration: {
            publicId: reservation.registration.publicId,
            createdAt: reservation.registration.createdAt,
          },
        },
        { status: 200 },
      );
    const registration = reservation.registration;
    let emailStatus = "pending";
    try {
      const delivery = await deliverRegistrationEmail(registration.id);
      emailStatus = delivery.status;
    } catch {
      console.error("Registration email lifecycle could not be completed.");
    }
    return NextResponse.json(
      {
        registration: {
          publicId: registration.publicId,
          createdAt: registration.createdAt,
          emailStatus,
        },
      },
      { status: 201 },
    );
  } catch (error) {
    const code =
      error && typeof error === "object" && "code" in error ? error.code : "";
    const message = error instanceof Error ? error.message : "";
    if (keyHash) {
      try {
        const prior = await db.registration.findFirst({
          where: { eventId: event.id, idempotencyKeyHash: keyHash },
          select: { publicId: true, createdAt: true, requestHash: true },
        });
        if (prior) {
          if (prior.requestHash !== requestHash)
            return NextResponse.json(
              { error: "This registration request key was already used." },
              { status: 409 },
            );
          return NextResponse.json(
            {
              registration: {
                publicId: prior.publicId,
                createdAt: prior.createdAt,
              },
            },
            { status: 200 },
          );
        }
      } catch {
        // Preserve the original persistence error if replay lookup is unavailable.
      }
    }
    if (code === "P2002")
      return NextResponse.json(
        { error: "This email is already registered for the event." },
        { status: 409 },
      );
    if (
      message === "This event has reached its registration limit." ||
      message === "This ticket category is full." ||
      message === "Registration is currently closed." ||
      message === "This registration request key was already used."
    )
      return NextResponse.json(
        { error: message },
        { status: 409 },
      );
    console.error("Registration persistence failed", {
      name: error instanceof Error ? error.name : "unknown",
      code: typeof code === "string" ? code : "unknown",
    });
    return NextResponse.json(
      { error: "Registration could not be completed." },
      { status: 500 },
    );
  }
}
