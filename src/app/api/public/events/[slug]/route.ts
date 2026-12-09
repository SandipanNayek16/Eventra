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
      _count: { select: { registrations: true } },
    },
  });
  if (!event)
    return NextResponse.json({ error: "Event not found." }, { status: 404 });
  return NextResponse.json({
    event: {
      ...event,
      tickets: event.tickets.map((t) => ({
        ...t,
        remaining: Math.max(0, t.capacity - t.sold),
      })),
      eventRemaining: Math.max(0, event.capacity - event.registrationsCount),
    },
  });
}
