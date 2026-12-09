import "dotenv/config";
import { execFileSync } from "node:child_process";
import path from "node:path";
import { assertAllowedDatabase, backupSQLite, root } from "./database-safety.mjs";

const operation = process.argv[2];
const allowed = ["dev.db", "demo.db"];
const databasePath = assertAllowedDatabase(process.env.DATABASE_URL, allowed);
if (operation === "push" && path.basename(databasePath) !== "dev.db" && path.basename(databasePath) !== "demo.db")
  throw new Error("Database safety guard: db push is limited to the explicit development or demo database.");
if (operation !== "push" && operation !== "migrate-deploy" && operation !== "migrate-status")
  throw new Error("Database safety guard: unsupported Prisma operation.");
if (operation === "push" || operation === "migrate-deploy") await backupSQLite(databasePath);

const args = operation === "push"
  ? ["db", "push"]
  : operation === "migrate-deploy"
    ? ["migrate", "deploy"]
    : ["migrate", "status"];
console.info(`Database target: ${databasePath}`);
execFileSync(
  process.execPath,
  [path.join(root, "node_modules", "prisma", "build", "index.js"), ...args],
  { cwd: root, stdio: "inherit", env: process.env },
);
