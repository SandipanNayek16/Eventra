import assert from "node:assert/strict";
import { randomUUID, createHash } from "node:crypto";
import { Prisma } from "@prisma/client";
import { PrismaClient } from "../node_modules/.prisma/client-postgres/index.js";

const databaseUrl = process.env.DATABASE_URL ?? "";
let target;
try {
  target = new URL(databaseUrl);
} catch {
  throw new Error("PostgreSQL smoke guard: DATABASE_URL must be a valid PostgreSQL URL.");
}
if (
  !["postgres:", "postgresql:"].includes(target.protocol) ||
  !target.hostname.endsWith(".neon.tech")
) {
  throw new Error("PostgreSQL smoke guard: only Neon PostgreSQL targets are allowed.");
}

const db = new PrismaClient();
const keyHash = createHash("sha256")
  .update(`eventra-postgres-smoke:${randomUUID()}`)
  .digest("hex");
const now = new Date();
const resetAt = new Date(now.getTime() + 60_000);
class ExpectedRollback extends Error {}

try {
  const connection = await db.$queryRaw`SELECT 1 AS "ok"`;
  assert.equal(Number(connection[0]?.ok), 1);

  await assert.rejects(
    db.$transaction(async (tx) => {
      const insert = () => tx.$queryRaw(Prisma.sql`
        INSERT INTO "RateLimitBucket" ("keyHash", "count", "resetAt")
        VALUES (${keyHash}, 1, ${resetAt})
        ON CONFLICT ("keyHash") DO UPDATE SET
          "count" = CASE WHEN "RateLimitBucket"."resetAt" <= ${now} THEN 1 ELSE "RateLimitBucket"."count" + 1 END,
          "resetAt" = CASE WHEN "RateLimitBucket"."resetAt" <= ${now} THEN ${resetAt} ELSE "RateLimitBucket"."resetAt" END
        RETURNING "count", "resetAt"
      `);
      assert.equal(Number((await insert())[0]?.count), 1);
      assert.equal(Number((await insert())[0]?.count), 2);
      throw new ExpectedRollback("Rollback the uniquely keyed smoke row.");
    }),
    ExpectedRollback,
  );

  assert.equal(
    await db.rateLimitBucket.findUnique({ where: { keyHash } }),
    null,
    "The smoke transaction must not persist its test row.",
  );
  console.info("Neon PostgreSQL runtime smoke passed: pooled connection, rate-limit upsert, and transaction rollback.");
} finally {
  await db.rateLimitBucket.deleteMany({ where: { keyHash } });
  await db.$disconnect();
}
