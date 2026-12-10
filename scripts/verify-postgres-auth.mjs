import assert from "node:assert/strict";
import { createHash, randomUUID } from "node:crypto";
import { PrismaClient } from "../node_modules/.prisma/client-postgres/index.js";

const databaseUrl = process.env.DATABASE_URL ?? "";
let target;
try {
  target = new URL(databaseUrl);
} catch {
  throw new Error("Authentication smoke guard: DATABASE_URL must be a valid PostgreSQL URL.");
}
if (
  !["postgres:", "postgresql:"].includes(target.protocol) ||
  !target.hostname.endsWith(".neon.tech")
) {
  throw new Error("Authentication smoke guard: only Neon PostgreSQL targets are allowed.");
}

const baseUrl = process.env.EVENTRA_AUTH_SMOKE_URL ?? "http://127.0.0.1:3101";
const parsedBaseUrl = new URL(baseUrl);
const email = `eventra-auth-smoke-${randomUUID()}@example.test`;
const name = `Auth smoke ${randomUUID().slice(0, 8)}`;
const password = `Smoke-${randomUUID()}-Pass!`;
const address = "127.0.0.1";
const emailLimitHashes = ["signup-email", "login-email"].map((prefix) =>
  createHash("sha256")
    .update(`${prefix}:${email.toLowerCase()}`)
    .digest("hex"),
);
const addressLimitHashes = ["signup", "login"].map((prefix) =>
  createHash("sha256")
    .update(`${prefix}:${address}`)
    .digest("hex"),
);
const db = new PrismaClient();

try {
  const signup = await fetch(new URL("/api/auth/register", baseUrl), {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Origin: parsedBaseUrl.origin,
      "x-vercel-forwarded-for": address,
    },
    body: JSON.stringify({
      name,
      email,
      phone: "0000000000",
      password,
      description: "Disposable PostgreSQL auth smoke test.",
    }),
  });
  const signupBody = await signup.json().catch(() => null);
  assert.equal(signup.status, 201, "PostgreSQL organization registration must succeed.");
  assert.equal(signupBody?.organization?.email, email);

  const login = await fetch(new URL("/api/auth/login", baseUrl), {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Origin: parsedBaseUrl.origin,
      "x-vercel-forwarded-for": address,
    },
    body: JSON.stringify({ email, password }),
  });
  const loginBody = await login.json().catch(() => null);
  assert.equal(login.status, 200, "PostgreSQL sign-in must succeed.");
  assert.equal(loginBody?.organization?.email, email);

  const cookie = login.headers.get("set-cookie")?.split(";", 1)[0];
  assert.match(cookie ?? "", /^eventra_session=/, "Sign-in must set the session cookie.");
  const session = await fetch(new URL("/api/session", baseUrl), {
    headers: { Cookie: cookie },
  });
  const sessionBody = await session.json().catch(() => null);
  assert.equal(session.status, 200, "The signed session must resolve from PostgreSQL.");
  assert.equal(sessionBody?.organization?.email, email);
  console.info("Neon PostgreSQL auth smoke passed: signup, login, and signed-session lookup.");
} finally {
  const organization = await db.organization.findUnique({
    where: { email },
    select: { id: true },
  });
  if (organization) {
    await db.organization.delete({ where: { id: organization.id } });
  }
  await db.rateLimitBucket.deleteMany({
    where: { keyHash: { in: [...emailLimitHashes, ...addressLimitHashes] } },
  });
  await db.$disconnect();
}
