import { NextResponse } from "next/server";
import { db } from "@/lib/db";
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
  return NextResponse.json({
    event: {
      id: event.id,
      name: event.name,
      slug: event.slug,
      description: event.description,
      category: event.category,
      venue: event.venue,
      mode: event.mode,
      organizerName: event.organizerName,
      startsAt: event.startsAt,
      endsAt: event.endsAt,
      timeZone: event.timeZone,
      registrationOpens: event.registrationOpens,
      registrationCloses: event.registrationCloses,
      bannerUrl: event.bannerUrl,
      logoUrl: event.logoUrl,
      themeColor: event.themeColor,
      capacity: event.capacity,
      registrationsCount: event.registrationsCount,
      isClosed: event.isClosed,
      pageConfig: event.publishedPageConfig ?? event.pageConfig,
      formConfig: event.publishedFormConfig ?? event.formConfig,
      organization: event.organization,
      tickets: event.tickets.map((t) => ({
        id: t.id,
        name: t.name,
        remaining: Math.max(0, t.capacity - t.sold),
      })),
      eventRemaining: Math.max(0, event.capacity - event.registrationsCount),
    },
  });
}
