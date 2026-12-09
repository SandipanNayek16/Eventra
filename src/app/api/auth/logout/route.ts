import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { db } from "@/lib/db";
import { getOrganization, hasValidOrigin } from "@/lib/session";
export async function POST(request: Request) {
  if (!hasValidOrigin(request))
    return NextResponse.json(
      { error: "Request origin is not allowed." },
      { status: 403 },
    );
  const organization = await getOrganization();
  if (organization)
    await db.organization.updateMany({
      where: { id: organization.id },
      data: { sessionVersion: { increment: 1 } },
    });
  (await cookies()).delete("eventra_session");
  return NextResponse.json({ ok: true });
}
