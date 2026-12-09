import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { db } from "@/lib/db";
import { getOrganization, hasValidOrigin } from "@/lib/session";
import { mediaBelongsToOrganization, mediaUrl } from "@/lib/validation";

const profileSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().email().max(160),
  phone: z.string().trim().min(7).max(24),
  description: z.string().max(500),
  logoUrl: mediaUrl.nullable(),
  currentPassword: z.string().max(128).optional(),
});

export async function GET() {
  const viewer = await getOrganization();
  if (!viewer)
    return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  const organization = await db.organization.findUnique({
    where: { id: viewer.id },
    select: { id: true, name: true, email: true, phone: true, description: true, logoUrl: true },
  });
  return organization
    ? NextResponse.json({ organization }, { headers: { "Cache-Control": "no-store" } })
    : NextResponse.json({ error: "Organization not found." }, { status: 404 });
}

export async function PATCH(request: Request) {
  if (!hasValidOrigin(request))
    return NextResponse.json({ error: "Request origin is not allowed." }, { status: 403 });
  const viewer = await getOrganization();
  if (!viewer)
    return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  const body = profileSchema.safeParse(await request.json().catch(() => null));
  if (!body.success)
    return NextResponse.json(
      { error: body.error.issues[0]?.message ?? "Check the organization details." },
      { status: 400 },
    );
  const current = await db.organization.findUnique({
    where: { id: viewer.id },
    select: { email: true, passwordHash: true, logoUrl: true },
  });
  if (!current)
    return NextResponse.json({ error: "Organization not found." }, { status: 404 });
  const logoUrl = body.data.logoUrl;
  const mediaOwned = logoUrl?.startsWith("/api/media/")
    ? Boolean(await db.mediaAsset.findFirst({
        where: { id: logoUrl.slice("/api/media/".length), organizationId: viewer.id },
        select: { id: true },
      }))
    : mediaBelongsToOrganization(logoUrl, viewer.id) || logoUrl === current.logoUrl;
  if (!mediaOwned)
    return NextResponse.json({ error: "Upload the logo to this organization first." }, { status: 400 });
  const email = body.data.email.toLowerCase();
  if (email !== current.email) {
    if (!body.data.currentPassword || !(await bcrypt.compare(body.data.currentPassword, current.passwordHash)))
      return NextResponse.json({ error: "Enter your current password to change the sign-in email." }, { status: 403 });
  }
  try {
    const organization = await db.organization.update({
      where: { id: viewer.id },
      data: {
        name: body.data.name,
        email,
        phone: body.data.phone,
        description: body.data.description,
        logoUrl: body.data.logoUrl,
      },
      select: { id: true, name: true, email: true, phone: true, description: true, logoUrl: true },
    });
    return NextResponse.json({ organization }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error && typeof error === "object" && "code" in error && error.code === "P2002")
      return NextResponse.json({ error: "An account already exists for this email." }, { status: 409 });
    console.error("Organization profile update failed");
    return NextResponse.json({ error: "Could not save organization settings." }, { status: 500 });
  }
}
