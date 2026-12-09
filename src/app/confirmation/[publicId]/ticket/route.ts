import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { registrationPresentationSchema } from "@/lib/publication";
import { renderRegistrationTicket } from "@/lib/ticket";

export const runtime = "nodejs";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ publicId: string }> },
) {
  const { publicId } = await params;
  if (!/^EV-[A-F0-9-]{36}$/.test(publicId))
    return new Response(null, { status: 404, headers: { "Cache-Control": "private, no-store" } });
  const registration = await db.registration.findUnique({
    where: { publicId },
    select: {
      publicId: true,
      fullName: true,
      presentationSnapshot: true,
      event: {
        select: {
          name: true,
          slug: true,
          startsAt: true,
          endsAt: true,
          timeZone: true,
          venue: true,
          organizerName: true,
          organizerEmail: true,
          organizerPhone: true,
          publishedRevision: true,
        },
      },
      ticket: { select: { name: true } },
    },
  });
  if (!registration)
    return new Response(null, { status: 404, headers: { "Cache-Control": "private, no-store" } });
  const saved = registrationPresentationSchema.safeParse(registration.presentationSnapshot);
  if (registration.presentationSnapshot && !saved.success)
    return NextResponse.json({ error: "Ticket details are unavailable." }, { status: 503, headers: { "Cache-Control": "private, no-store" } });
  const presentation = saved.success
    ? saved.data
    : {
        eventName: registration.event.name,
        eventSlug: registration.event.slug,
        publishedRevision: registration.event.publishedRevision ?? 1,
        startsAt: registration.event.startsAt.toISOString(),
        endsAt: registration.event.endsAt.toISOString(),
        timeZone: registration.event.timeZone,
        venue: registration.event.venue,
        bannerUrl: null,
        organizerName: registration.event.organizerName,
        organizerEmail: registration.event.organizerEmail,
        organizerPhone: registration.event.organizerPhone,
        ticketName: registration.ticket.name,
      };
  try {
    const pdf = await renderRegistrationTicket({
      publicId: registration.publicId,
      fullName: registration.fullName,
      presentation,
    });
    return new Response(Buffer.from(pdf), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="eventra-ticket-${registration.publicId}.pdf"`,
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return NextResponse.json({ error: "The ticket could not be generated." }, { status: 503, headers: { "Cache-Control": "private, no-store" } });
  }
}
