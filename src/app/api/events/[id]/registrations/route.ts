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
  const { id } = await params;
  const event = await db.event.findFirst({
    where: { id, organizationId: org.id },
  });
  if (!event)
    return NextResponse.json({ error: "Event not found." }, { status: 404 });
  const query = new URL(request.url).searchParams;
  const search = query.get("q")?.trim().slice(0, 100) ?? "";
  const ticketId = query.get("ticket") ?? "";
  const from = query.get("from"),
    to = query.get("to");
  const page = Math.max(
    1,
    Math.min(100000, Number.parseInt(query.get("page") ?? "1", 10) || 1),
  );
  const pageSize = Math.max(
    1,
    Math.min(100, Number.parseInt(query.get("pageSize") ?? "50", 10) || 50),
  );
  const validDate = (v: string | null) =>
    v && z.string().date().safeParse(v).success ? v : null;
  const where = {
    eventId: id,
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
      ...(validDate(from) ? { gte: new Date(`${from}T00:00:00.000Z`) } : {}),
      ...(validDate(to) ? { lte: new Date(`${to}T23:59:59.999Z`) } : {}),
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
    registrations: registrations.map(({ confirmationToken, ...registration }) => ({
      ...registration,
      needsSecureLink: !confirmationToken,
    })),
    page,
    pageSize,
    total,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
  });
}
