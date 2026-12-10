import { execFileSync } from "node:child_process";
import path from "node:path";
import { root } from "./database-safety.mjs";

const operation = process.argv[2];
if (operation !== "migrate-deploy" && operation !== "migrate-status") {
  throw new Error("PostgreSQL safety guard: only migrate-deploy and migrate-status are allowed.");
}

const databaseUrl = process.env.DIRECT_URL;
if (!databaseUrl) throw new Error("PostgreSQL safety guard: DIRECT_URL is required for migrations.");

let target;
try {
  target = new URL(databaseUrl);
} catch {
  throw new Error("PostgreSQL safety guard: DIRECT_URL must be a valid PostgreSQL URL.");
}

if (
  !["postgres:", "postgresql:"].includes(target.protocol) ||
  !target.hostname.endsWith(".neon.tech") ||
  target.hostname.includes("-pooler")
) {
  throw new Error("PostgreSQL safety guard: migrations require a direct Neon PostgreSQL URL.");
}

const prismaOperation = operation === "migrate-deploy" ? "deploy" : "status";
console.info(`PostgreSQL migration target: ${target.hostname}${target.pathname}`);
execFileSync(
  process.execPath,
  [
    path.join(root, "node_modules", "prisma", "build", "index.js"),
    "migrate",
    prismaOperation,
    "--schema",
    "prisma/postgres/schema.prisma",
  ],
  { cwd: root, stdio: "inherit", env: process.env },
);
