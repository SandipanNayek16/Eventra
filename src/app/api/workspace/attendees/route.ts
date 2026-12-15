import { NextResponse } from "next/server";
import { z } from "zod";
import { getOrganization } from "@/lib/session";
import { db, usesPostgres } from "@/lib/db";
const schema = z.object({
  q: z.string().max(160).default(""),
  page: z.coerce.number().int().min(1).max(10000).default(1),
});
export async function GET(request: Request) {
  const organization = await getOrganization();
  if (!organization)
    return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  const parsed = schema.safeParse(
    Object.fromEntries(new URL(request.url).searchParams),
  );
  if (!parsed.success)
    return NextResponse.json(
      { error: "Invalid attendee search." },
      { status: 400 },
    );
  const { page } = parsed.data;
  const q = parsed.data.q.trim();
  const search = { contains: q, ...(usesPostgres ? { mode: "insensitive" as const } : {}) };
  const where = {
    event: { organizationId: organization.id },
    OR: [
      { fullName: search },
      { email: search },
      { phone: search },
      { event: { name: search } },
    ],
  };
  const [total, attendees] = await Promise.all([
    db.registration.count({ where }),
    db.registration.findMany({
      where,
      skip: (page - 1) * 25,
      take: 25,
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        publicId: true,
        fullName: true,
        email: true,
        phone: true,
        createdAt: true,
        emailStatus: true,
        event: { select: { id: true, name: true } },
        ticket: { select: { name: true } },
        answers: { select: { id: true, label: true, value: true } },
      },
    }),
  ]);
  return NextResponse.json({ attendees, total, pages: Math.ceil(total / 25) });
}
