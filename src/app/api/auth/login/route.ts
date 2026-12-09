import { NextResponse } from "next/server";
import { z } from "zod";
import bcrypt from "bcryptjs";
import { db } from "@/lib/db";
import {
  assertAuthConfiguration,
  hasValidOrigin,
  setSession,
} from "@/lib/session";
import { clientAddress, consumeRateLimit } from "@/lib/rate-limit";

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
  const rate = await consumeRateLimit(
    `login:${clientAddress(request)}`,
    10,
    15 * 60 * 1000,
  );
  if (!rate.allowed)
    return NextResponse.json(
      { error: "Too many sign-in attempts. Try again later." },
      {
        status: 429,
        headers: { "Retry-After": String(rate.retryAfterSeconds) },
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
