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
  const fields = await db.registrationAnswer.findMany({
    where: { registration: { eventId: id } },
    distinct: ["fieldId"],
    select: { fieldId: true, label: true },
    orderBy: { fieldId: "asc" },
  });
  const columns = [
    "Registration ID",
    "Name",
    "Email",
    "Phone",
    "Ticket",
    "Registered at",
    ...fields.map((field) => `${field.label} [${field.fieldId}]`),
  ];
  const startedAt = new Date();
  let cursor: string | undefined;
  let first = true;
  const stream = new ReadableStream<Uint8Array>({
    async pull(controller) {
      try {
        if (first) {
          controller.enqueue(
            new TextEncoder().encode(`\uFEFF${toCsv([columns])}\r\n`),
          );
          first = false;
        }
        const participants = await db.registration.findMany({
          where: { eventId: id, createdAt: { lte: startedAt } },
          include: { ticket: { select: { name: true } }, answers: true },
          orderBy: [{ createdAt: "asc" }, { id: "asc" }],
          take: 250,
          ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
        });
        if (!participants.length) {
          controller.close();
          return;
        }
        cursor = participants.at(-1)?.id;
        const rows = participants.map((participant) => {
          const answers = new Map(
            participant.answers.map((answer) => [
              answer.fieldId,
              answer.valueJson == null
                ? answer.value
                : Array.isArray(answer.valueJson)
                  ? answer.valueJson.join(", ")
                  : String(answer.valueJson),
            ]),
          );
          return [
            participant.publicId,
            participant.fullName,
            participant.email,
            participant.phone,
            participant.ticket.name,
            participant.createdAt.toISOString(),
            ...fields.map((field) => answers.get(field.fieldId) ?? ""),
          ];
        });
        controller.enqueue(new TextEncoder().encode(`${toCsv(rows)}\r\n`));
      } catch (error) {
        controller.error(error);
      }
    },
  });
  return new Response(stream, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${event.slug}-participants.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
