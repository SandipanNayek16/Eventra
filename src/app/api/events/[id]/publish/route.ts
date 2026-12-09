import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { getOrganization, hasValidOrigin } from "@/lib/session";
import { Prisma } from "@prisma/client";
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
  const body = z
    .object({
      published: z.boolean().optional(),
      closed: z.boolean().optional(),
      cancelled: z.boolean().optional(),
    })
    .safeParse(await request.json().catch(() => null));
  if (!body.success)
    return NextResponse.json(
      { error: "Invalid event action." },
      { status: 400 },
    );
  const event = await db.event.findFirst({
    where: { id, organizationId: org.id },
  });
  if (!event)
    return NextResponse.json({ error: "Event not found." }, { status: 404 });
  try {
    const updated = await db.event.update({
      where: { id, organizationId: org.id, updatedAt: event.updatedAt },
      data: {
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
        ...(body.data.published === true
          ? {
              publishedPageConfig: event.pageConfig as Prisma.InputJsonValue,
              publishedFormConfig: event.formConfig as Prisma.InputJsonValue,
            }
          : {}),
      },
    });
    return NextResponse.json({ event: updated });
  } catch {
    return NextResponse.json(
      {
        error:
          "Event changed while this action was being saved. Reload and try again.",
      },
      { status: 409 },
    );
  }
}
