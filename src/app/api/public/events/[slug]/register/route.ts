import { NextResponse } from "next/server";
import { z } from "zod";
import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import {
  migrateLegacyFormConfig,
  registrationFormSchema,
} from "@/lib/validation";
import {
  consumeTrustedAddressLimit,
  consumeRateLimit,
} from "@/lib/rate-limit";
import { validateRegistrationAnswers } from "@/lib/registration-validation";
import { withSqliteWriteQueue } from "@/lib/sqlite-write-queue";
import { deliverRegistrationEmail } from "@/lib/email-lifecycle";
import { createHash } from "node:crypto";
import {
  createOpaqueTicketToken,
  ensureTicketAccessTokens,
} from "@/lib/ticket-access";
import { waitAtRegistrationTestBarrier } from "@/lib/registration-test-barrier";
import {
  createRegistrationPresentation,
  resolvePublishedPresentation,
} from "@/lib/publication";

async function privateRegistrationResult(registration: {
  id: string;
  publicId: string;
  createdAt: Date;
  emailStatus?: string;
}) {
  const credentials = await ensureTicketAccessTokens(registration.id);
  if (!credentials) throw new Error("Registration credentials are unavailable.");
  return {
    registration: {
      reference: registration.publicId,
      confirmationToken: credentials.confirmationToken,
      createdAt: registration.createdAt,
      ...(registration.emailStatus
        ? { emailStatus: registration.emailStatus }
        : {}),
    },
  };
}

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

export async function GET(
  request: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  const idempotencyKey = request.headers.get("idempotency-key")?.trim() ?? "";
  if (!/^[A-Za-z0-9_-]{16,128}$/.test(idempotencyKey))
    return NextResponse.json(
      { error: "A valid registration recovery key is required." },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  const { slug } = await params;
  const event = await db.event.findUnique({
    where: { slug },
    select: { id: true, isPublished: true, isCancelled: true },
  });
  if (!event)
    return NextResponse.json(
      { error: "Event not found." },
      { status: 404, headers: { "Cache-Control": "no-store" } },
    );
  if (!event.isPublished || event.isCancelled)
    return NextResponse.json(
      { error: "Registration recovery is unavailable." },
      { status: 404, headers: { "Cache-Control": "no-store" } },
    );
  const addressRate = await consumeTrustedAddressLimit(
    "registration-recovery-global",
    request,
    60,
    10 * 60 * 1000,
  );
  if ("unavailable" in addressRate && addressRate.unavailable)
    return NextResponse.json(
      { error: "Trusted proxy rate limiting is not configured." },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  if (!addressRate.allowed)
    return NextResponse.json(
      { error: "Registration recovery is temporarily rate limited." },
      {
        status: 429,
        headers: {
          "Cache-Control": "no-store",
          "Retry-After": String(addressRate.retryAfterSeconds),
        },
      },
    );
  const eventRate = await consumeRateLimit(
    `registration-recovery-event:${event.id}`,
    30,
    10 * 60 * 1000,
  );
  if (!eventRate.allowed)
    return NextResponse.json(
      { error: "Registration recovery is temporarily rate limited." },
      {
        status: 429,
        headers: {
          "Cache-Control": "no-store",
          "Retry-After": String(eventRate.retryAfterSeconds),
        },
      },
    );
  const keyHash = createHash("sha256").update(idempotencyKey).digest("hex");
  const limit = await consumeRateLimit(
    `registration-recovery:${event.id}:${keyHash}`,
    10,
    10 * 60 * 1000,
  );
  if (!limit.allowed)
    return NextResponse.json(
      { error: "Registration recovery is temporarily rate limited." },
      {
        status: 429,
        headers: {
          "Cache-Control": "no-store",
          "Retry-After": String(limit.retryAfterSeconds),
        },
      },
    );
  const registration = await db.registration.findFirst({
    where: { eventId: event.id, idempotencyKeyHash: keyHash },
    select: { id: true, publicId: true, createdAt: true },
  });
  if (!registration)
    return new Response(null, {
      status: 404,
      headers: { "Cache-Control": "no-store" },
    });
  try {
    return NextResponse.json(await privateRegistrationResult(registration), {
      headers: { "Cache-Control": "no-store" },
    });
  } catch {
    return NextResponse.json(
      { error: "Registration recovery is temporarily unavailable." },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
}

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
    include: {
      tickets: true,
      organization: { select: { name: true, logoUrl: true } },
    },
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
      select: { id: true, publicId: true, createdAt: true, requestHash: true },
    });
    if (!prior) return null;
    if (prior.requestHash !== requestHash)
      return NextResponse.json(
        { error: "This registration request key was already used." },
        { status: 409 },
      );
    try {
      return NextResponse.json(await privateRegistrationResult(prior), {
        status: 200,
        headers: { "Cache-Control": "no-store" },
      });
    } catch {
      return NextResponse.json(
        { error: "Registration recovery is temporarily unavailable." },
        { status: 503, headers: { "Cache-Control": "no-store" } },
      );
    }
  };
  const replayResponse = await replay();
  if (replayResponse) return replayResponse;
  const addressRate = await consumeTrustedAddressLimit(
    `registration:${event.id}`,
    request,
    120,
    10 * 60 * 1000,
  );
  if ("unavailable" in addressRate && addressRate.unavailable)
    return NextResponse.json(
      { error: "Trusted proxy rate limiting is not configured." },
      { status: 503, headers: { "Cache-Control": "no-store" } },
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
  const presentationResolution = resolvePublishedPresentation(
    event.publishedEventConfig,
    {
      name: event.name,
      description: event.description,
      category: event.category,
      venue: event.venue,
      mode: event.mode,
      organizerName: event.organizerName,
      organizerEmail: event.organizerEmail,
      organizerPhone: event.organizerPhone,
      organizationName: event.organization.name,
      organizationLogoUrl: event.organization.logoUrl,
      startsAt: event.startsAt.toISOString(),
      endsAt: event.endsAt.toISOString(),
      timeZone: event.timeZone,
      registrationOpens: event.registrationOpens?.toISOString() ?? null,
      registrationCloses: event.registrationCloses?.toISOString() ?? null,
      bannerUrl: event.bannerUrl,
      logoUrl: event.logoUrl,
      themeColor: event.themeColor,
      pageConfig: event.publishedPageConfig ?? event.pageConfig,
      formConfig: event.publishedFormConfig ?? event.formConfig,
      tickets: event.tickets.map(({ id, name }) => ({ id, name })),
    },
  );
  if (!presentationResolution.ok)
    return NextResponse.json(
      { error: "The published event configuration is unavailable." },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  const publishedPresentation = presentationResolution.data;
  if (
    event.isClosed ||
    (event.registrationOpens && now < event.registrationOpens) ||
    (event.registrationCloses && now >= event.registrationCloses) ||
    now >= new Date(publishedPresentation.startsAt)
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
  const registrationPresentation = createRegistrationPresentation(
    publishedPresentation,
    event.slug,
    ticket.id,
    event.publishedRevision ?? event.revision,
  );
  if (!registrationPresentation)
    return NextResponse.json(
      { error: "The published event presentation is unavailable." },
      { status: 503 },
    );
  await waitAtRegistrationTestBarrier(
    request.headers.get("x-eventra-test-publish-race"),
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
  const eventRate = await consumeRateLimit(
    `registration-event:${event.id}`,
    500,
    10 * 60 * 1000,
  );
  if (!eventRate.allowed)
    return NextResponse.json(
      { error: "This event has received many registration attempts. Try again later." },
      {
        status: 429,
        headers: { "Retry-After": String(eventRate.retryAfterSeconds) },
      },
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
            select: { id: true, publicId: true, createdAt: true, requestHash: true },
          });
          if (prior) {
            if (prior.requestHash !== requestHash)
              throw new Error(
                "This registration request key was already used.",
              );
            return { kind: "replay" as const, registration: prior };
          }
        }
        const admissionNow = new Date();
        if (admissionNow >= new Date(publishedPresentation.startsAt))
          throw new Error("Registration is currently closed.");
        if (event.registrationOpens && admissionNow < event.registrationOpens)
          throw new Error("Registration is not open yet.");
        if (event.registrationCloses && admissionNow >= event.registrationCloses)
          throw new Error("Registration is currently closed.");
        const eventSeat = await tx.event.updateMany({
          where: {
            id: event.id,
            isPublished: true,
            isClosed: false,
            isCancelled: false,
            publishedRevision: event.publishedRevision,
            publishedFormVersion: event.publishedFormVersion,
            registrationOpens: event.registrationOpens,
            registrationCloses: event.registrationCloses,
            registrationsCount: { lt: tx.event.fields.capacity },
          },
          data: { registrationsCount: { increment: 1 } },
        });
        if (!eventSeat.count) {
          const currentEvent = await tx.event.findUnique({
            where: { id: event.id },
            select: {
              publishedFormVersion: true,
              publishedRevision: true,
              isPublished: true,
              isClosed: true,
              isCancelled: true,
              registrationOpens: true,
              registrationCloses: true,
            },
          });
          if (
            currentEvent &&
            currentEvent.publishedFormVersion !== event.publishedFormVersion
          )
            throw new Error("PUBLISHED_FORM_CHANGED");
          if (
            currentEvent &&
            currentEvent.publishedRevision !== event.publishedRevision
          )
            throw new Error("PUBLISHED_EVENT_CHANGED");
          if (currentEvent?.isCancelled)
            throw new Error("This event has been cancelled.");
          if (currentEvent?.isClosed || !currentEvent?.isPublished)
            throw new Error("Registration is currently closed.");
          if (
            currentEvent?.registrationOpens &&
            now < currentEvent.registrationOpens
          )
            throw new Error("Registration is not open yet.");
          if (
            currentEvent?.registrationCloses &&
            now >= currentEvent.registrationCloses
          )
            throw new Error("Registration is currently closed.");
          if (
            currentEvent &&
            (currentEvent.registrationOpens?.getTime() ?? null) !==
              (event.registrationOpens?.getTime() ?? null) ||
            currentEvent &&
              (currentEvent.registrationCloses?.getTime() ?? null) !==
                (event.registrationCloses?.getTime() ?? null)
          )
            throw new Error("REGISTRATION_WINDOW_CHANGED");
          throw new Error("This event has reached its registration limit.");
        }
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
            confirmationToken: createOpaqueTicketToken(),
            verificationToken: createOpaqueTicketToken(),
            ticketDownloadToken: createOpaqueTicketToken(),
            eventId: event.id,
            ticketId: ticket.id,
            fullName,
            email,
            phone: typeof phoneValue === "string" ? phoneValue.trim() : "",
            formSnapshot: fields.data,
            idempotencyKeyHash: keyHash,
            requestHash,
            presentationSnapshot:
              registrationPresentation as unknown as Prisma.InputJsonValue,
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
            confirmationToken: true,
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
        await privateRegistrationResult(reservation.registration),
        { status: 200, headers: { "Cache-Control": "no-store" } },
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
      await privateRegistrationResult({ ...registration, emailStatus }),
      { status: 201, headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    const code =
      error && typeof error === "object" && "code" in error ? error.code : "";
    const message = error instanceof Error ? error.message : "";
    if (keyHash) {
      try {
        const prior = await db.registration.findFirst({
          where: { eventId: event.id, idempotencyKeyHash: keyHash },
          select: { id: true, publicId: true, createdAt: true, requestHash: true },
        });
        if (prior) {
          if (prior.requestHash !== requestHash)
            return NextResponse.json(
              { error: "This registration request key was already used." },
              { status: 409 },
            );
          return NextResponse.json(
            await privateRegistrationResult(prior),
            { status: 200, headers: { "Cache-Control": "no-store" } },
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
    if (message === "PUBLISHED_FORM_CHANGED")
      return NextResponse.json(
        {
          code: "PUBLISHED_FORM_CHANGED",
          error: "The registration form was just updated. We refreshed it; review the fields and try again.",
        },
        { status: 409 },
      );
    if (message === "PUBLISHED_EVENT_CHANGED")
      return NextResponse.json(
        {
          code: "PUBLISHED_EVENT_CHANGED",
          error: "Event details changed while you were registering. Refresh the event and try again.",
        },
        { status: 409 },
      );
    if (message === "REGISTRATION_WINDOW_CHANGED")
      return NextResponse.json(
        {
          code: "REGISTRATION_WINDOW_CHANGED",
          error: "Registration availability changed. Refresh the event and try again.",
        },
        { status: 409 },
      );
    if (
      message === "This event has reached its registration limit." ||
      message === "This ticket category is full." ||
      message === "Registration is not open yet." ||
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
