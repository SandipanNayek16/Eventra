import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import {
  migrateLegacyFormConfig,
  registrationFormSchema,
} from "@/lib/validation";

const publishedPresentationSchema = z.object({
  name: z.string(),
  description: z.string(),
  category: z.string(),
  venue: z.string(),
  mode: z.string(),
  organizerName: z.string(),
  organizerEmail: z.string(),
  organizerPhone: z.string(),
  organizationName: z.string(),
  organizationLogoUrl: z.string().nullable(),
  startsAt: z.string().datetime(),
  endsAt: z.string().datetime(),
  timeZone: z.string(),
  registrationOpens: z.string().datetime().nullable(),
  registrationCloses: z.string().datetime().nullable(),
  bannerUrl: z.string().nullable(),
  logoUrl: z.string().nullable(),
  themeColor: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  pageConfig: z.unknown(),
  formConfig: z.unknown(),
  tickets: z.array(z.object({ id: z.string(), name: z.string() })),
});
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
  const ticketChoices = presentation.tickets.map((ticket) => {
    const operational = operationalTicketById.get(ticket.id);
    return {
      id: ticket.id,
      name: ticket.name,
      remaining: operational
        ? Math.max(0, operational.capacity - operational.sold)
        : 0,
    };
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
      registrationOpens: presentation.registrationOpens,
      registrationCloses: presentation.registrationCloses,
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
      eventRemaining: Math.max(0, event.capacity - event.registrationsCount),
    },
  });
}
