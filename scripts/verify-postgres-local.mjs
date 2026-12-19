import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { PrismaClient } from "../node_modules/.prisma/client-postgres/index.js";

const url = process.env.EVENTRA_TEST_POSTGRES_URL;
let target;
try { target = new URL(url); } catch { throw new Error("Set EVENTRA_TEST_POSTGRES_URL to an empty local test database."); }
if (!["postgres:", "postgresql:"].includes(target.protocol) ||
    !["127.0.0.1", "localhost", "[::1]"].includes(target.hostname) ||
    !/^\/eventra_test_[a-f0-9]{32}$/.test(target.pathname)) {
  throw new Error("Only a uniquely named loopback PostgreSQL test database is allowed.");
}
const env = { ...process.env, DATABASE_URL: url, DIRECT_URL: url };
const db = new PrismaClient({ datasourceUrl: url });
try {
  const rows = await db.$queryRaw`SELECT COUNT(*)::int AS count FROM information_schema.tables WHERE table_schema = 'public' AND table_type = 'BASE TABLE'`;
  assert.equal(rows[0].count, 0, "The test database must be empty.");
} finally {
  await db.$disconnect();
}
for (const args of [
  ["node_modules/prisma/build/index.js", "migrate", "deploy", "--schema", "prisma/postgres/schema.prisma"],
  ["node_modules/@playwright/test/cli.js", "test", "--config", "playwright.postgres.config.ts", "security-capacity.spec.ts", "registration.spec.ts"],
]) {
  const result = spawnSync(process.execPath, args, { env, stdio: "inherit", timeout: 600_000 });
  if (result.status !== 0) throw new Error("Local PostgreSQL verification failed.");
}
console.info("Local PostgreSQL registration and capacity verification passed.");
