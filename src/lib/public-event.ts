import { z } from "zod";
import { db } from "@/lib/db";
import {
  eventSchema,
  migrateLegacyFormConfig,
  registrationFormSchema,
} from "@/lib/validation";
import { resolvePublishedPresentation } from "@/lib/publication";
import { registrationAvailability } from "@/lib/registration-availability";

export async function getPublicEvent(slug: string) {
  if (
    !z
      .string()
      .max(128)
      .regex(/^[a-zA-Z0-9_-]+$/)
      .safeParse(slug).success
  )
    return { status: 404 as const };
  const event = await db.event.findFirst({
    where: { slug, isPublished: true, isCancelled: false },
    include: {
      organization: { select: { name: true, logoUrl: true } },
      tickets: { orderBy: { createdAt: "asc" } },
    },
  });
  if (!event) return { status: 404 as const };
  const presentationResult = resolvePublishedPresentation(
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
  if (!presentationResult.ok) return { status: 503 as const };
  const presentation = presentationResult.data;
  const page = eventSchema.shape.pageConfig.safeParse(presentation.pageConfig);
  if (!page.success) return { status: 503 as const };
  const operationalTicketById = new Map(
    event.tickets.map((ticket) => [ticket.id, ticket]),
  );
  const eventRemaining = Math.max(0, event.capacity - event.registrationsCount);
  const ticketChoices = presentation.tickets.map((ticket) => {
    const operational = operationalTicketById.get(ticket.id);
    return {
      id: ticket.id,
      name: ticket.name,
      remaining: operational
        ? Math.min(
            eventRemaining,
            Math.max(0, operational.capacity - operational.sold),
          )
        : 0,
    };
  });
  const now = new Date();
  const availability = registrationAvailability({
    now,
    published: event.isPublished,
    cancelled: event.isCancelled,
    manuallyClosed: event.isClosed,
    startsAt: presentation.startsAt,
    registrationOpens: event.registrationOpens,
    registrationCloses: event.registrationCloses,
    eventRemaining,
    ticketRemaining: ticketChoices.map((ticket) => ticket.remaining),
  });
  return {
    status: 200 as const,
    event: {
      id: event.id,
      name: presentation.name,
      slug: event.slug,
      description: presentation.description,
      category: presentation.category,
      venue: presentation.venue,
      mode: presentation.mode,
      organizerName: presentation.organizerName,
      organizerEmail: presentation.organizerEmail,
      organizerPhone: presentation.organizerPhone,
      startsAt: presentation.startsAt,
      endsAt: presentation.endsAt,
      timeZone: presentation.timeZone,
      // Registration windows are operational controls and remain live.
      registrationOpens: availability.registrationOpens,
      registrationCloses: availability.registrationCloses,
      bannerUrl: presentation.bannerUrl,
      logoUrl: presentation.logoUrl,
      themeColor: presentation.themeColor,
      capacity: event.capacity,
      registrationsCount: event.registrationsCount,
      isClosed: event.isClosed,
      pageConfig: page.data,
      formConfig: registrationFormSchema.parse(
        migrateLegacyFormConfig(presentation.formConfig),
      ),
      organization: {
        name: presentation.organizationName,
        logoUrl: presentation.organizationLogoUrl,
      },
      tickets: ticketChoices,
      eventRemaining: availability.remainingSeats,
      availability,
    },
  };
}
