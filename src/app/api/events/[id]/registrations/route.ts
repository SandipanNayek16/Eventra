import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { getOrganization } from "@/lib/session";
export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const org = await getOrganization();
  if (!org)
    return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  const parsedId = z.object({ id: z.string().cuid() }).safeParse(await params);
  const parsedQuery = z
    .object({
      q: z.string().trim().max(100).default(""),
      ticket: z.union([z.string().cuid(), z.literal("")]).default(""),
      from: z.string().date().optional(),
      to: z.string().date().optional(),
      page: z.coerce.number().int().min(1).max(100000).default(1),
      pageSize: z.coerce.number().int().min(1).max(100).default(50),
      status: z
        .enum([
          "all",
          "pending",
          "sending",
          "accepted",
          "delivered",
          "failed",
          "skipped",
        ])
        .default("all"),
    })
    .safeParse(Object.fromEntries(new URL(request.url).searchParams));
  if (!parsedId.success || !parsedQuery.success)
    return NextResponse.json(
      { error: "Invalid registration filters." },
      { status: 400 },
    );
  const { id } = parsedId.data;
  const {
    q: search,
    ticket: ticketId,
    from,
    to,
    page,
    pageSize,
    status,
  } = parsedQuery.data;
  if (from && to && from > to)
    return NextResponse.json({ error: "Invalid date range." }, { status: 400 });
  const event = await db.event.findFirst({
    where: { id, organizationId: org.id },
  });
  if (!event)
    return NextResponse.json({ error: "Event not found." }, { status: 404 });
  const where = {
    eventId: id,
    ...(status !== "all" ? { emailStatus: status } : {}),
    ...(ticketId ? { ticketId } : {}),
    ...(search
      ? {
          OR: [
            { fullName: { contains: search } },
            { email: { contains: search } },
            { phone: { contains: search } },
          ],
        }
      : {}),
    createdAt: {
      ...(from ? { gte: new Date(`${from}T00:00:00.000Z`) } : {}),
      ...(to ? { lte: new Date(`${to}T23:59:59.999Z`) } : {}),
    },
  };
  const [registrations, total] = await Promise.all([
    db.registration.findMany({
      where,
      select: {
        id: true,
        publicId: true,
        fullName: true,
        email: true,
        phone: true,
        createdAt: true,
        ticketId: true,
        emailStatus: true,
        confirmationToken: true,
        ticket: { select: { name: true } },
        answers: true,
      },
      orderBy: { createdAt: "desc" },
      take: pageSize,
      skip: (page - 1) * pageSize,
    }),
    db.registration.count({ where }),
  ]);
  return NextResponse.json({
    registrations: registrations.map(
      ({ confirmationToken, ...registration }) => ({
        ...registration,
        needsSecureLink: !confirmationToken,
      }),
    ),
    page,
    pageSize,
    total,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
  });
}
