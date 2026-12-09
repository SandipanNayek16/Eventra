import { execFileSync } from "node:child_process";
import { closeSync, existsSync, mkdirSync, openSync } from "node:fs";
import { resolve } from "node:path";

export default function setup() {
  const testDatabase = resolve("prisma/test.db");
  mkdirSync(resolve("prisma"), { recursive: true });
  if (!existsSync(testDatabase)) closeSync(openSync(testDatabase, "a"));
  execFileSync(
    process.execPath,
    [
      resolve("node_modules/prisma/build/index.js"),
      "db",
      "push",
      "--force-reset",
      "--skip-generate",
    ],
    {
      stdio: "inherit",
      env: {
        ...process.env,
        DATABASE_URL: "file:./test.db",
        AUTH_SECRET: "eventra-playwright-only-secret-do-not-use-outside-tests",
      },
    },
  );
}
