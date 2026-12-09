import { db } from "@/lib/db";
import { getOrganization } from "@/lib/session";
import { NextResponse } from "next/server";
import { toCsv } from "@/lib/csv";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const org = await getOrganization();
  if (!org)
    return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  const { id } = await params;
  const event = await db.event.findFirst({
    where: { id, organizationId: org.id },
    select: { slug: true },
  });
  if (!event)
    return NextResponse.json({ error: "Event not found." }, { status: 404 });
  const participants = await db.registration.findMany({
    where: { eventId: id },
    include: { ticket: { select: { name: true } }, answers: true },
    orderBy: { createdAt: "asc" },
  });
  const columns = [
    "Registration ID",
    "Name",
    "Email",
    "Phone",
    "Ticket",
    "Registered at",
    ...Array.from(
      new Set(participants.flatMap((p) => p.answers.map((a) => a.label))),
    ),
  ];
  const rows = participants.map((p) => [
    p.publicId,
    p.fullName,
    p.email,
    p.phone,
    p.ticket.name,
    p.createdAt.toISOString(),
    ...columns
      .slice(6)
      .map((label) => p.answers.find((a) => a.label === label)?.value ?? ""),
  ]);
  const csv = toCsv([columns, ...rows]);
  return new Response(`\uFEFF${csv}`, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${event.slug}-participants.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
