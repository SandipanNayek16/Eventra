import { NextResponse } from "next/server";
import { getOrganization } from "@/lib/session";
import { getWorkspaceDashboard } from "@/lib/workspace-dashboard";

export async function GET() {
  const org = await getOrganization();
  if (!org) return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  return NextResponse.json(await getWorkspaceDashboard(org.id), { headers: { "Cache-Control": "private, no-store" } });
}
