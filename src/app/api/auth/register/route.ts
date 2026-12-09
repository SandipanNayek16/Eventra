import { NextResponse } from "next/server";
import { z } from "zod";
import bcrypt from "bcryptjs";
import { db } from "@/lib/db";
import {
  assertAuthConfiguration,
  hasValidOrigin,
  setSession,
} from "@/lib/session";
import { mediaBelongsToOrganization, mediaUrl } from "@/lib/validation";
import { consumeRateLimit, consumeTrustedAddressLimit } from "@/lib/rate-limit";

const schema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().email().max(160),
  phone: z.string().trim().min(7).max(24),
  password: z
    .string()
    .min(10)
    .max(128)
    .refine(
      (value) => Buffer.byteLength(value, "utf8") <= 72,
      "Password must be 72 UTF-8 bytes or fewer.",
    ),
  description: z.string().max(500).default(""),
  logoUrl: mediaUrl.or(z.literal("")).default(""),
});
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
    "signup",
    request,
    8,
    60 * 60 * 1000,
  );
  if ("unavailable" in addressRate && addressRate.unavailable)
    return NextResponse.json(
      { error: "Trusted proxy rate limiting is not configured." },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  if (!addressRate.allowed)
    return NextResponse.json(
      { error: "Too many account creation attempts. Try again later." },
      {
        status: 429,
        headers: { "Retry-After": String(addressRate.retryAfterSeconds) },
      },
    );
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success)
    return NextResponse.json(
      {
        error:
          "Enter a valid organization name, email, phone, and password (10+ characters).",
      },
      { status: 400 },
    );
  const accountRate = await consumeRateLimit(
    `signup-email:${parsed.data.email.toLowerCase()}`,
    5,
    24 * 60 * 60 * 1000,
  );
  if (!accountRate.allowed)
    return NextResponse.json(
      { error: "Too many account creation attempts for this email. Try again later." },
      { status: 429 },
    );
  if (!mediaBelongsToOrganization(parsed.data.logoUrl, ""))
    return NextResponse.json(
      {
        error: "Organization imagery must be uploaded after account creation.",
      },
      { status: 400 },
    );
  try {
    const { password, ...organizationData } = parsed.data;
    const organization = await db.organization.create({
      data: {
        ...organizationData,
        email: parsed.data.email.toLowerCase(),
        logoUrl: parsed.data.logoUrl || null,
        passwordHash: await bcrypt.hash(password, 12),
      },
      select: { id: true, name: true, email: true },
    });
    await setSession(organization.id);
    return NextResponse.json({ organization }, { status: 201 });
  } catch (error) {
    if (
      error &&
      typeof error === "object" &&
      "code" in error &&
      error.code === "P2002"
    )
      return NextResponse.json(
        { error: "An account already exists for this email." },
        { status: 409 },
      );
    console.error("Organization registration failed", {
      name: error instanceof Error ? error.name : "unknown",
      code:
        error && typeof error === "object" && "code" in error
          ? error.code
          : undefined,
    });
    return NextResponse.json(
      { error: "Could not create the organization." },
      { status: 500 },
    );
  }
}
