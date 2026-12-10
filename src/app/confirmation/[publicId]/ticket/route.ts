import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import {
  createRegistrationPresentation,
  resolveRegistrationPresentation,
} from "@/lib/publication";
import { renderRegistrationTicket } from "@/lib/ticket";
import { opaqueTicketTokenPattern } from "@/lib/ticket-access";

export const runtime = "nodejs";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ publicId: string }> },
) {
  const { publicId } = await params;
  const query = new URL(request.url).searchParams;
  const authorized = z.object({
    publicId: z.string().regex(/^EV-[A-F0-9-]{36}$/),
    downloadToken: z.string().regex(opaqueTicketTokenPattern),
  }).safeParse({
    publicId,
    downloadToken: query.get("download"),
  });
  if (!authorized.success)
    return new Response(null, { status: 404, headers: { "Cache-Control": "private, no-store" } });
  const registration = await db.registration.findFirst({
    where: {
      publicId: authorized.data.publicId,
      ticketDownloadToken: authorized.data.downloadToken,
    },
    select: {
      publicId: true,
      verificationToken: true,
      fullName: true,
      presentationSnapshot: true,
      event: {
        select: {
          slug: true,
          publishedRevision: true,
          publishedEventConfig: true,
          isCancelled: true,
        },
      },
      ticketId: true,
    },
  });
  if (!registration)
    return new Response(null, { status: 404, headers: { "Cache-Control": "private, no-store" } });
  if (!registration.verificationToken)
    return NextResponse.json({ error: "Ticket details are unavailable." }, { status: 503, headers: { "Cache-Control": "private, no-store" } });
  const legacyPresentation = createRegistrationPresentation(
    registration.event.publishedEventConfig,
    registration.event.slug,
    registration.ticketId,
    registration.event.publishedRevision ?? 1,
  );
  const resolved = resolveRegistrationPresentation(
    registration.presentationSnapshot,
    legacyPresentation,
  );
  if (!resolved.ok)
    return NextResponse.json({ error: "Saved registration details are unavailable." }, { status: 503, headers: { "Cache-Control": "private, no-store" } });
  try {
    const pdf = await renderRegistrationTicket({
      publicId: registration.publicId,
      verificationToken: registration.verificationToken,
      fullName: registration.fullName,
      presentation: resolved.data,
      isCancelled: registration.event.isCancelled,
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
