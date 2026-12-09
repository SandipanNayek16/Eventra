import { NextResponse } from "next/server";
import { getOrganization } from "@/lib/session";
export async function GET() {
  const organization = await getOrganization();
  return NextResponse.json(
    { organization },
    { status: organization ? 200 : 401 },
  );
}
