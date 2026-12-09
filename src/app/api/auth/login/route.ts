import { NextResponse } from "next/server";
import { z } from "zod";
import bcrypt from "bcryptjs";
import { db } from "@/lib/db";
import {
  assertAuthConfiguration,
  hasValidOrigin,
  setSession,
} from "@/lib/session";
import { consumeRateLimit, consumeTrustedAddressLimit } from "@/lib/rate-limit";

export async function POST(request: Request) {
  if (!hasValidOrigin(request))
    return NextResponse.json(
      { error: "Request origin is not allowed." },
      { status: 403 },
    );
  try {
    assertAuthConfiguration();
  } catch {
    return NextResponse.json(
      { error: "Authentication is temporarily unavailable." },
      { status: 503 },
    );
  }
  const addressRate = await consumeTrustedAddressLimit(
    "login",
    request,
    10,
    15 * 60 * 1000,
  );
  if ("unavailable" in addressRate && addressRate.unavailable)
    return NextResponse.json(
      { error: "Trusted proxy rate limiting is not configured." },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  if (!addressRate.allowed)
    return NextResponse.json(
      { error: "Too many sign-in attempts. Try again later." },
      {
        status: 429,
        headers: { "Retry-After": String(addressRate.retryAfterSeconds) },
      },
    );
  const parsed = z
    .object({
      email: z.string().email(),
      password: z
        .string()
        .min(1)
        .max(128)
        .refine((value) => Buffer.byteLength(value, "utf8") <= 72),
    })
    .safeParse(await request.json().catch(() => null));
  if (!parsed.success)
    return NextResponse.json(
      { error: "Enter a valid email and password." },
      { status: 400 },
    );
  const accountRate = await consumeRateLimit(
    `login-email:${parsed.data.email.toLowerCase()}`,
    10,
    15 * 60 * 1000,
  );
  if (!accountRate.allowed)
    return NextResponse.json(
      { error: "Too many sign-in attempts for this email. Try again later." },
      { status: 429 },
    );
  const organization = await db.organization.findUnique({
    where: { email: parsed.data.email.toLowerCase() },
  });
  if (
    !organization ||
    !(await bcrypt.compare(parsed.data.password, organization.passwordHash))
  )
    return NextResponse.json(
      { error: "Email or password is incorrect." },
      { status: 401 },
    );
  await setSession(organization.id);
  return NextResponse.json({
    organization: {
      id: organization.id,
      name: organization.name,
      email: organization.email,
    },
  });
}
