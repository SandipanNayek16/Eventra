import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { db } from "@/lib/db";

const key = () => {
  const secret = process.env.AUTH_SECRET;
  if (!secret || secret.length < 32)
    throw new Error("AUTH_SECRET must contain at least 32 characters");
  return new TextEncoder().encode(secret);
};

export async function setSession(organizationId: string) {
  const token = await new SignJWT({ organizationId })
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
    return db.organization.findUnique({
      where: { id: payload.organizationId },
      select: { id: true, name: true, email: true, logoUrl: true },
    });
  } catch {
    return null;
  }
}
