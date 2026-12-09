import { execFileSync } from "node:child_process";
import { closeSync, openSync } from "node:fs";
import path from "node:path";

const root = process.cwd();

export default async function setup() {
  const databaseUrl = process.env.EVENTRA_E2E_DATABASE_URL;
  if (!databaseUrl)
    throw new Error("Playwright refused to run without a unique isolated test database URL.");
  if (!databaseUrl.startsWith("file:"))
    throw new Error("Playwright refused a non-SQLite test database URL.");
  const filename = decodeURIComponent(databaseUrl.slice(5).split("?")[0]).replace(/^\.\//, "");
  if (!/^eventra-e2e-[a-f0-9-]{36}\.db$/.test(filename))
    throw new Error("Playwright requires a unique eventra-e2e-<uuid>.db database.");
  const testDatabase = path.resolve(root, "prisma", filename);
  if (!testDatabase.startsWith(`${path.resolve(root, "prisma")}${path.sep}`))
    throw new Error("Playwright test database must stay inside prisma/.");
  closeSync(openSync(testDatabase, "wx"));
  execFileSync(
    process.execPath,
    [
      path.join(root, "node_modules", "prisma", "build", "index.js"),
      "db",
      "push",
      "--skip-generate",
    ],
    {
      cwd: root,
      stdio: "inherit",
      env: {
        ...process.env,
        DATABASE_URL: databaseUrl,
        AUTH_SECRET: "eventra-playwright-only-secret-do-not-use-outside-tests",
      },
    },
  );
  console.info(`Playwright isolated SQLite database: ${testDatabase}`);
}
