import { NextResponse } from "next/server";
import { z } from "zod";
import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { getOrganization, hasValidOrigin } from "@/lib/session";
import { publishedMediaReferences } from "@/lib/publication";

const actionSchema = z.object({
  expectedRevision: z.number().int().min(1).optional(),
  published: z.boolean().optional(),
  closed: z.boolean().optional(),
  cancelled: z.boolean().optional(),
}).refine((value) =>
  value.published !== undefined ||
  value.closed !== undefined ||
  value.cancelled !== undefined,
"Choose an event action.");

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  if (!hasValidOrigin(request))
    return NextResponse.json(
      { error: "Request origin is not allowed." },
      { status: 403 },
    );
  const org = await getOrganization();
  if (!org)
    return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  const { id } = await params;
  const body = actionSchema.safeParse(await request.json().catch(() => null));
  if (!body.success)
    return NextResponse.json(
      { error: body.error.issues[0]?.message ?? "Invalid event action." },
      { status: 400 },
    );

  try {
    const updated = await db.$transaction(async (tx) => {
      const event = await tx.event.findFirst({
        where: {
          id,
          organizationId: org.id,
          ...(body.data.expectedRevision !== undefined
            ? { revision: body.data.expectedRevision }
            : {}),
        },
        include: {
          tickets: { orderBy: { createdAt: "asc" } },
          organization: { select: { name: true, logoUrl: true } },
        },
      });
      if (!event) throw new Error("EVENT_STALE_OR_MISSING");

      const publishing = body.data.published === true;
      const presentation = publishing
        ? {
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
            pageConfig: event.pageConfig,
            formConfig: event.formConfig,
            tickets: event.tickets.map(({ id: ticketId, name }) => ({
              id: ticketId,
              name,
            })),
          }
        : undefined;
      const update = await tx.event.updateMany({
        where: { id, organizationId: org.id, revision: event.revision },
        data: {
          revision: { increment: 1 },
          ...(body.data.published !== undefined
            ? { isPublished: body.data.published }
            : {}),
          ...(body.data.closed !== undefined
            ? { isClosed: body.data.closed }
            : {}),
          ...(body.data.cancelled !== undefined
            ? {
                isCancelled: body.data.cancelled,
                isClosed: body.data.cancelled,
                ...(body.data.cancelled ? { isPublished: false } : {}),
              }
            : {}),
          ...(presentation
            ? {
                publishedRevision: event.revision + 1,
                publishedPageConfig: event.pageConfig as Prisma.InputJsonValue,
                publishedFormConfig: event.formConfig as Prisma.InputJsonValue,
                publishedEventConfig: presentation as Prisma.InputJsonValue,
                publishedMediaRefs: publishedMediaReferences(
                  presentation,
                ) as Prisma.InputJsonValue,
                publishedFormVersion: { increment: 1 },
              }
            : {}),
        },
      });
      if (!update.count) throw new Error("EVENT_STALE_OR_MISSING");
      return tx.event.findFirstOrThrow({
        where: { id, organizationId: org.id },
      });
    });
    return NextResponse.json({ event: updated });
  } catch (error) {
    if (error instanceof Error && error.message === "EVENT_STALE_OR_MISSING") {
      const exists = await db.event.findFirst({
        where: { id, organizationId: org.id },
        select: { id: true },
      });
      return exists
        ? NextResponse.json(
            { error: "Event changed while this action was being saved. Reload and try again." },
            { status: 409 },
          )
        : NextResponse.json({ error: "Event not found." }, { status: 404 });
    }
    console.error("Event publish update failed");
    return NextResponse.json(
      { error: "Could not update event status." },
      { status: 500 },
    );
  }
}
