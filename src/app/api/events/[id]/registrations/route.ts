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
  const validDate = (v: string | null) =>
    v && z.string().date().safeParse(v).success ? v : null;
  const registrations = await db.registration.findMany({
    where: {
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
    },
    include: { ticket: { select: { name: true } }, answers: true },
    orderBy: { createdAt: "desc" },
    take: 500,
  });
  return NextResponse.json({ registrations });
}
