import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import {
  migrateLegacyFormConfig,
  registrationFormSchema,
} from "@/lib/validation";
import { publishedPresentationSchema } from "@/lib/publication";
import { registrationAvailability } from "@/lib/registration-availability";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  const { slug } = await params;
  const event = await db.event.findFirst({
    where: { slug, isPublished: true, isCancelled: false },
    include: {
      organization: { select: { name: true, logoUrl: true } },
      tickets: { orderBy: { createdAt: "asc" } },
    },
  });
  if (!event)
    return NextResponse.json({ error: "Event not found." }, { status: 404 });
  const presentationResult = event.publishedEventConfig
    ? publishedPresentationSchema.safeParse(event.publishedEventConfig)
    : null;
  if (presentationResult && !presentationResult.success)
    return NextResponse.json(
      { error: "The published event configuration is unavailable." },
      { status: 503 },
    );
  const presentation = presentationResult?.success
    ? presentationResult.data
    : {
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
      };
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
        ? Math.min(eventRemaining, Math.max(0, operational.capacity - operational.sold))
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
  return NextResponse.json({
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
      pageConfig: presentation.pageConfig,
      formConfig: registrationFormSchema.parse(
        migrateLegacyFormConfig(
          presentation.formConfig,
        ),
      ),
      organization: {
        name: presentation.organizationName,
        logoUrl: presentation.organizationLogoUrl,
      },
      tickets: ticketChoices,
      eventRemaining: availability.remainingSeats,
      availability,
    },
  });
}
