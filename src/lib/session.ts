import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { db } from "@/lib/db";

export const assertAuthConfiguration = () => {
  key();
};
const key = () => {
  const secret = process.env.AUTH_SECRET;
  if (!secret || secret.length < 32)
    throw new Error("AUTH_SECRET must contain at least 32 characters");
  return new TextEncoder().encode(secret);
};

export async function setSession(organizationId: string) {
  const organization = await db.organization.findUnique({
    where: { id: organizationId },
    select: { sessionVersion: true },
  });
  if (!organization) throw new Error("Organization not found");
  const token = await new SignJWT({
    organizationId,
    sessionVersion: organization.sessionVersion,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("7d")
    .sign(key());
  (await cookies()).set("eventra_session", token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });
}

export async function getOrganization() {
  const token = (await cookies()).get("eventra_session")?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, key());
    if (typeof payload.organizationId !== "string") return null;
    const organization = await db.organization.findUnique({
      where: { id: payload.organizationId },
      select: {
        id: true,
        name: true,
        email: true,
        logoUrl: true,
        sessionVersion: true,
      },
    });
    if (!organization || payload.sessionVersion !== organization.sessionVersion)
      return null;
    return {
      id: organization.id,
      name: organization.name,
      email: organization.email,
      logoUrl: organization.logoUrl,
    };
  } catch {
    return null;
  }
}

export function hasValidOrigin(request: Request) {
  const origin = request.headers.get("origin");
  if (!origin) return true;
  try {
    const parsedOrigin = new URL(origin);
    const requestUrl = new URL(request.url);
    const host =
      request.headers.get("x-forwarded-host")?.split(",")[0]?.trim() ||
      request.headers.get("host") ||
      requestUrl.host;
    const protocol =
      request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim() ||
      requestUrl.protocol.replace(":", "");
    return (
      parsedOrigin.host === host && parsedOrigin.protocol === `${protocol}:`
    );
  } catch {
    return false;
  }
}
