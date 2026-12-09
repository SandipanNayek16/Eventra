import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getOrganization, hasValidOrigin } from "@/lib/session";
import { eventSchema, mediaBelongsToOrganization } from "@/lib/validation";
import { landingPageMediaUrls } from "@/lib/landing-sections";

type Ctx = { params: Promise<{ id: string }> };
export async function GET(_request: Request, { params }: Ctx) {
  const org = await getOrganization();
  if (!org)
    return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  const { id } = await params;
  const event = await db.event.findFirst({
    where: { id, organizationId: org.id },
    include: {
      tickets: true,
      organization: { select: { name: true, logoUrl: true } },
      _count: { select: { registrations: true } },
    },
  });
  return event
    ? NextResponse.json({ event })
    : NextResponse.json({ error: "Event not found." }, { status: 404 });
}
export async function PATCH(request: Request, { params }: Ctx) {
  if (!hasValidOrigin(request))
    return NextResponse.json(
      { error: "Request origin is not allowed." },
      { status: 403 },
    );
  const org = await getOrganization();
  if (!org)
    return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  const { id } = await params;
  const input = eventSchema.safeParse(await request.json().catch(() => null));
  if (!input.success)
    return NextResponse.json(
      { error: input.error.issues[0]?.message ?? "Check the event details." },
      { status: 400 },
    );
  const data = input.data;
  if (new Date(data.endsAt) <= new Date(data.startsAt))
    return NextResponse.json(
      { error: "End time must be after the start time." },
      { status: 400 },
    );
  const event = await db.event.findFirst({
    where: { id, organizationId: org.id },
    include: { tickets: true },
  });
  if (!event)
    return NextResponse.json({ error: "Event not found." }, { status: 404 });
  const ownsMedia = async (value: string | null | undefined, previous: string | null) => {
    if (value === previous && value && !value.startsWith("/api/uploads/") && !value.startsWith("/api/media/"))
      return true;
    if (value?.startsWith("/api/media/")) {
      const id = value.slice("/api/media/".length);
      return Boolean(await db.mediaAsset.findFirst({ where: { id, organizationId: org.id }, select: { id: true } }));
    }
    return mediaBelongsToOrganization(value, org.id);
  };
  if (!(await ownsMedia(data.bannerUrl, event.bannerUrl)) || !(await ownsMedia(data.logoUrl, event.logoUrl)))
    return NextResponse.json(
      { error: "Event imagery must belong to your organization." },
      { status: 400 },
    );
  const existingSectionMedia = new Set(landingPageMediaUrls(event.pageConfig));
  if (!(await Promise.all(landingPageMediaUrls(data.pageConfig).map((value) =>
    ownsMedia(value, existingSectionMedia.has(value) ? value : null),
  ))).every(Boolean))
    return NextResponse.json({ error: "Section imagery must belong to your organization." }, { status: 400 });
  if (!Number.isInteger(data.expectedRevision))
    return NextResponse.json(
      { error: "Reload this event before saving your changes." },
      { status: 409 },
    );
  try {
    const updated = await db.$transaction(async (tx) => {
      const eventCapacity = await tx.event.updateMany({
        where: {
          id,
          organizationId: org.id,
          revision: data.expectedRevision,
          formVersion: event.formVersion,
          registrationsCount: { lte: data.capacity },
        },
        data: { capacity: data.capacity, revision: { increment: 1 } },
      });
      if (!eventCapacity.count) {
        const latest = await tx.event.findFirst({
          where: { id, organizationId: org.id },
          select: { formVersion: true, revision: true },
        });
        if (
          latest &&
          (latest.formVersion !== event.formVersion ||
            latest.revision !== data.expectedRevision)
        )
          throw new Error("Event changed while being saved. Reload and try again.");
        throw new Error(
          "Event capacity cannot be less than existing registrations.",
        );
      }

      const currentTickets = await tx.ticketCategory.findMany({
        where: { eventId: id },
      });
      const keep = new Set(
        data.tickets.map((t) => t.id).filter((x): x is string => Boolean(x)),
      );
      for (const ticket of currentTickets)
        if (!keep.has(ticket.id) && ticket.sold > 0)
          throw new Error(
            "Cannot remove a ticket category that has registrations.",
          );
      await tx.ticketCategory.deleteMany({
        where: { eventId: id, sold: 0, id: { notIn: [...keep] } },
      });
      for (const ticket of data.tickets) {
        if (ticket.id) {
          const current = currentTickets.find((t) => t.id === ticket.id);
          if (!current) throw new Error("Invalid ticket category.");
          const changed = await tx.ticketCategory.updateMany({
            where: {
              id: ticket.id,
              eventId: id,
              sold: { lte: ticket.capacity },
            },
            data: { name: ticket.name, capacity: ticket.capacity },
          });
          if (!changed.count)
            throw new Error(
              "Ticket capacity cannot be less than seats already reserved.",
            );
        } else
          await tx.ticketCategory.create({
            data: { eventId: id, name: ticket.name, capacity: ticket.capacity },
          });
      }
      return tx.event.update({
        where: { id },
        data: {
          name: data.name,
          description: data.description,
          category: data.category,
          venue: data.venue,
          mode: data.mode,
          organizerName: data.organizerName,
          organizerEmail: data.organizerEmail,
          organizerPhone: data.organizerPhone,
          startsAt: new Date(data.startsAt),
          endsAt: new Date(data.endsAt),
          timeZone: data.timeZone,
          registrationOpens: data.registrationOpens
            ? new Date(data.registrationOpens)
            : null,
          registrationCloses: data.registrationCloses
            ? new Date(data.registrationCloses)
            : null,
          bannerUrl: data.bannerUrl || null,
          logoUrl: data.logoUrl || null,
          themeColor: data.themeColor,
          pageConfig: data.pageConfig,
          formConfig: data.formConfig,
          formVersion:
            event.formVersion +
            (JSON.stringify(event.formConfig) ===
            JSON.stringify(data.formConfig)
              ? 0
              : 1),
          capacity: data.capacity,
        },
        include: { tickets: true },
      });
    });
    return NextResponse.json({ event: updated });
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    const safeMessages = new Set([
      "Event capacity cannot be less than existing registrations.",
      "Cannot remove a ticket category that has registrations.",
      "Invalid ticket category.",
      "Ticket capacity cannot be less than seats already reserved.",
      "Event changed while being saved. Reload and try again.",
    ]);
    if (!safeMessages.has(message)) {
      console.error("Event update failed", {
        name: error instanceof Error ? error.name : "unknown",
        code:
          error && typeof error === "object" && "code" in error
            ? error.code
            : "unknown",
      });
      return NextResponse.json(
        { error: "Could not update the event." },
        { status: 500 },
      );
    }
    return NextResponse.json(
      { error: message },
      { status: message === "Event changed while being saved. Reload and try again." ? 409 : 400 },
    );
  }
}
export async function DELETE(_request: Request, { params }: Ctx) {
  if (!hasValidOrigin(_request))
    return NextResponse.json(
      { error: "Request origin is not allowed." },
      { status: 403 },
    );
  const org = await getOrganization();
  if (!org)
    return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  const { id } = await params;
  const ownedEvent = await db.event.findFirst({
    where: { id, organizationId: org.id },
    select: { id: true },
  });
  if (!ownedEvent)
    return NextResponse.json({ error: "Event not found." }, { status: 404 });
  const result = await db.event.deleteMany({
    where: { id, organizationId: org.id, registrations: { none: {} } },
  });
  return result.count
    ? NextResponse.json({ ok: true })
    : NextResponse.json(
        {
          error:
            "This event has registrations. Close or unpublish it to preserve attendee records.",
        },
        { status: 409 },
      );
}
