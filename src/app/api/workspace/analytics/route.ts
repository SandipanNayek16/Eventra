import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { getOrganization } from "@/lib/session";
import { workspaceTrend } from "@/lib/workspace-trend";
const schema = z.object({
  days: z.enum(["7", "30", "90", "all", "custom"]).default("30"),
  interval: z.enum(["day", "week", "month"]).default("day"),
  from: z.iso.date().optional(),
  to: z.iso.date().optional(),
});
export async function GET(request: Request) {
  const org = await getOrganization();
  if (!org)
    return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  const range = schema.safeParse(
    Object.fromEntries(new URL(request.url).searchParams),
  );
  if (!range.success)
    return NextResponse.json({ error: "Invalid range." }, { status: 400 });
  const { days, from: start, to: end } = range.data;
  const interval = days === "all" ? "month" : range.data.interval;
  const to =
    end && days === "custom" ? new Date(end + "T23:59:59.999Z") : new Date();
  let from = new Date(to);
  from.setUTCHours(0, 0, 0, 0);
  if (days === "custom") {
    if (!start || !end)
      return NextResponse.json(
        { error: "Choose both dates." },
        { status: 400 },
      );
    from = new Date(start + "T00:00:00Z");
  } else if (days === "all") {
    const first = await db.registration.findFirst({
      where: { event: { organizationId: org.id } },
      orderBy: { createdAt: "asc" },
      select: { createdAt: true },
    });
    if (first) from = first.createdAt;
  } else from.setUTCDate(from.getUTCDate() - Number(days) + 1);
  if (
    from > to ||
    (days === "custom" && to.getTime() - from.getTime() > 366 * 86400000)
  )
    return NextResponse.json(
      { error: "Choose an ordered range of up to one year." },
      { status: 400 },
    );
  return NextResponse.json(await workspaceTrend(org.id, from, to, interval), {
    headers: { "Cache-Control": "private, no-store" },
  });
}
