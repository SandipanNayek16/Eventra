import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getOrganization } from "@/lib/session";
import { eventSchema, mediaBelongsToOrganization } from "@/lib/validation";
import { landingPageMediaUrls } from "@/lib/landing-sections";

export async function GET() {
  const org = await getOrganization();
  if (!org)
    return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  const events = await db.event.findMany({
    where: { organizationId: org.id },
    include: { _count: { select: { registrations: true } }, tickets: true },
    orderBy: { startsAt: "asc" },
  });
  return NextResponse.json({ events });
}
export async function POST(request: Request) {
  const org = await getOrganization();
  if (!org)
    return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  const input = eventSchema.safeParse(await request.json().catch(() => null));
  if (!input.success)
    return NextResponse.json(
      { error: input.error.issues[0]?.message ?? "Check the event details." },
      { status: 400 },
    );
  const data = input.data;
  const ownsMedia = async (value: string | null | undefined) => {
    if (value?.startsWith("/api/media/"))
      return Boolean(await db.mediaAsset.findFirst({
        where: { id: value.slice("/api/media/".length), organizationId: org.id },
        select: { id: true },
      }));
    return mediaBelongsToOrganization(value, org.id);
  };
  if (!(await ownsMedia(data.bannerUrl)) || !(await ownsMedia(data.logoUrl)))
    return NextResponse.json(
      { error: "Event imagery must belong to your organization." },
      { status: 400 },
    );
  if (!(await Promise.all(landingPageMediaUrls(data.pageConfig).map(ownsMedia))).every(Boolean))
    return NextResponse.json({ error: "Section imagery must belong to your organization." }, { status: 400 });
  if (new Date(data.endsAt) <= new Date(data.startsAt))
    return NextResponse.json(
      { error: "End time must be after the start time." },
      { status: 400 },
    );
  const slug = `${data.name
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 45)}-${crypto.randomUUID().slice(0, 6)}`;
  const event = await db.event.create({
    data: {
      organizationId: org.id,
      name: data.name,
      slug,
      description: data.description,
      category: data.category,
      venue: data.venue,
      mode: data.mode,
      organizerName: data.organizerName,
      organizerEmail: data.organizerEmail,
      organizerPhone: data.organizerPhone,
      startsAt: new Date(data.startsAt),
      endsAt: new Date(data.endsAt),
      timeZone: data.timeZone,
      registrationOpens: data.registrationOpens
        ? new Date(data.registrationOpens)
        : null,
      registrationCloses: data.registrationCloses
        ? new Date(data.registrationCloses)
        : null,
      bannerUrl: data.bannerUrl || null,
      logoUrl: data.logoUrl || null,
      themeColor: data.themeColor,
      pageConfig: data.pageConfig,
      formConfig: data.formConfig,
      capacity: data.capacity,
      tickets: {
        create: data.tickets.map((t) => ({
          name: t.name,
          capacity: t.capacity,
        })),
      },
    },
  });
  return NextResponse.json({ event }, { status: 201 });
}
