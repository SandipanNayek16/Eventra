import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { fieldSchema } from "@/lib/validation";
import { sendRegistrationConfirmation } from "@/lib/email";
import { clientAddress, consumeRateLimit } from "@/lib/rate-limit";
import { validateRegistrationAnswers } from "@/lib/registration-validation";
import { withSqliteWriteQueue } from "@/lib/sqlite-write-queue";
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
  const rate = await consumeRateLimit(
    `registration:${clientAddress(request)}`,
    12,
    10 * 60 * 1000,
  );
  if (!rate.allowed)
    return NextResponse.json(
      { error: "Too many registration attempts. Try again later." },
      {
        status: 429,
        headers: { "Retry-After": String(rate.retryAfterSeconds) },
      },
    );
  const { slug } = await params;
  const body = schema.safeParse(await request.json().catch(() => null));
  if (!body.success)
    return NextResponse.json(
      { error: "Check the registration details." },
      { status: 400 },
    );
  const event = await db.event.findFirst({
    where: { slug, isPublished: true, isCancelled: false },
    include: { tickets: true },
  });
  if (!event)
    return NextResponse.json({ error: "Event not found." }, { status: 404 });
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
  const idempotencyKey = request.headers.get("idempotency-key")?.trim() ?? "";
  if (idempotencyKey && !/^[A-Za-z0-9_-]{16,128}$/.test(idempotencyKey))
    return NextResponse.json(
      { error: "Invalid registration request key." },
      { status: 400 },
    );
  const fields = z
    .array(fieldSchema)
    .safeParse(event.publishedFormConfig ?? event.formConfig);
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
      fields.data.find((f) => f.identityRole === "name")?.id ??
        fields.data.find((f) => f.label.trim().toLowerCase() === "full name")
          ?.id ??
        fields.data.find((f) => f.type === "text")?.id ??
        ""
    ];
  const fullName = typeof nameValue === "string" ? nameValue.trim() : "";
  const emailField =
    fields.data.find((f) => f.identityRole === "email") ??
    fields.data.find((f) => f.type === "email");
  const emailValue = body.data.answers[emailField?.id ?? ""];
  const email =
    typeof emailValue === "string" ? emailValue.trim().toLowerCase() : "";
  const phoneField =
    fields.data.find((f) => f.identityRole === "phone") ??
    fields.data.find((f) => f.type === "phone");
  const phoneValue = body.data.answers[phoneField?.id ?? ""];
  if (!fullName || !email || !z.string().email().safeParse(email).success)
    return NextResponse.json(
      { error: "Name and valid email are required." },
      { status: 400 },
    );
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
  if (keyHash) {
    const prior = await db.registration.findFirst({
      where: { eventId: event.id, idempotencyKeyHash: keyHash },
      select: {
        publicId: true,
        fullName: true,
        email: true,
        createdAt: true,
        requestHash: true,
      },
    });
    if (prior) {
      if (prior.requestHash !== requestHash)
        return NextResponse.json(
          { error: "This registration request key was already used." },
          { status: 409 },
        );
      return NextResponse.json({
        registration: {
          publicId: prior.publicId,
          fullName: prior.fullName,
          email: prior.email,
          createdAt: prior.createdAt,
        },
      });
    }
  }
  const registrationFields = fields.data
    .map((f) => ({ f, value: body.data.answers[f.id] }))
    .filter(
      (x) =>
        x.value !== undefined &&
        x.value !== "" &&
        !(Array.isArray(x.value) && x.value.length === 0),
    );
  try {
    const registration = await withSqliteWriteQueue("database", () =>
      db.$transaction(async (tx) => {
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
        return tx.registration.create({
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
      }),
    );
    const emailSent = await sendRegistrationConfirmation({
      to: registration.email,
      name: registration.fullName,
      eventName: registration.event.name,
      startsAt: registration.event.startsAt,
      timeZone: registration.event.timeZone,
      venue: registration.event.venue,
      ticket: registration.ticket.name,
      publicId: registration.publicId,
    });
    await withSqliteWriteQueue("database", () =>
      db.registration.update({
        where: { id: registration.id },
        data: {
          emailStatus: emailSent
            ? "sent"
            : process.env.RESEND_API_KEY && process.env.EMAIL_FROM
              ? "failed"
              : "skipped",
          emailAttemptCount: 1,
          emailLastAttemptAt: new Date(),
        },
      }),
    );
    return NextResponse.json(
      {
        registration: {
          publicId: registration.publicId,
          fullName: registration.fullName,
          email: registration.email,
          createdAt: registration.createdAt,
        },
      },
      { status: 201 },
    );
  } catch (error) {
    const code =
      error && typeof error === "object" && "code" in error ? error.code : "";
    if (code === "P2002")
      if (keyHash) {
        const prior = await db.registration.findFirst({
          where: { eventId: event.id, idempotencyKeyHash: keyHash },
          select: {
            publicId: true,
            fullName: true,
            email: true,
            createdAt: true,
            requestHash: true,
          },
        });
        if (prior?.requestHash === requestHash)
          return NextResponse.json({
            registration: {
              publicId: prior.publicId,
              fullName: prior.fullName,
              email: prior.email,
              createdAt: prior.createdAt,
            },
          });
      }
    if (code === "P2002")
      return NextResponse.json(
        { error: "This email is already registered for the event." },
        { status: 409 },
      );
    const message = error instanceof Error ? error.message : "";
    if (
      message === "This event has reached its registration limit." ||
      message === "This ticket category is full." ||
      message === "Registration is currently closed."
    )
      return NextResponse.json({ error: message }, { status: 409 });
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
