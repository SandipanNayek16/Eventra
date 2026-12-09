import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getOrganization } from "@/lib/session";
import { eventSchema } from "@/lib/validation";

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
  try {
    const updated = await db.$transaction(async (tx) => {
      const eventCapacity = await tx.event.updateMany({
        where: {
          id,
          organizationId: org.id,
          registrationsCount: { lte: data.capacity },
        },
        data: { capacity: data.capacity },
      });
      if (!eventCapacity.count)
        throw new Error("Event capacity cannot be less than existing registrations.");

      const currentTickets = await tx.ticketCategory.findMany({
        where: { eventId: id },
      });
      const keep = new Set(
        data.tickets.map((t) => t.id).filter((x): x is string => Boolean(x)),
      );
      for (const ticket of currentTickets)
        if (!keep.has(ticket.id) && ticket.sold > 0)
          throw new Error(
            `Cannot remove ${ticket.name}; it has registrations.`,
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
          capacity: data.capacity,
        },
        include: { tickets: true },
      });
    });
    return NextResponse.json({ event: updated });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Could not update event.",
      },
      { status: 400 },
    );
  }
}
export async function DELETE(_request: Request, { params }: Ctx) {
  const org = await getOrganization();
  if (!org)
    return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  const { id } = await params;
  const event = await db.event.findFirst({
    where: { id, organizationId: org.id },
    select: { _count: { select: { registrations: true } } },
  });
  if (!event)
    return NextResponse.json({ error: "Event not found." }, { status: 404 });
  if (event._count.registrations > 0)
    return NextResponse.json(
      {
        error:
          "This event has registrations. Close or unpublish it to preserve attendee records.",
      },
      { status: 409 },
    );
  const result = await db.event.deleteMany({
    where: { id, organizationId: org.id },
  });
  return result.count
    ? NextResponse.json({ ok: true })
    : NextResponse.json({ error: "Event not found." }, { status: 404 });
}
