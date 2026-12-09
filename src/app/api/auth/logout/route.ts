import { NextResponse } from "next/server";
import { cookies } from "next/headers";
export async function POST() {
  (await cookies()).delete("eventra_session");
  return NextResponse.json({ ok: true });
}
