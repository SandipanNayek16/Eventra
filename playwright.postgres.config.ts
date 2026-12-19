import { defineConfig, devices } from "@playwright/test";

const url = process.env.EVENTRA_TEST_POSTGRES_URL;
const target = new URL(url ?? "invalid:");
if (!["postgres:", "postgresql:"].includes(target.protocol) ||
  !["127.0.0.1", "localhost", "[::1]"].includes(target.hostname) ||
  !/^\/eventra_test_[a-f0-9]{32}$/.test(target.pathname)) {
  throw new Error("A uniquely named loopback PostgreSQL test database is required.");
}

export default defineConfig({
  testDir: "./e2e",
  workers: 1,
  retries: 0,
  reporter: "list",
  use: { ...devices["Desktop Chrome"], baseURL: "http://127.0.0.1:3100", trace: "retain-on-failure" },
  webServer: [
    { command: "node scripts/email-sandbox.mjs", port: 2526, env: { EVENTRA_SMTP_PORT: "2526" } },
    {
      command: "npm run dev -- --hostname 127.0.0.1 --port 3100",
      url: "http://127.0.0.1:3100",
      reuseExistingServer: false,
      timeout: 120_000,
      env: {
        DATABASE_URL: url!, DIRECT_URL: url!,
        AUTH_SECRET: "eventra-playwright-only-secret-do-not-use-outside-tests",
        NEXT_PUBLIC_APP_URL: "http://127.0.0.1:3100",
        EVENTRA_ENABLE_TEST_HOOKS: "1",
        SMTP_URL: "smtp://127.0.0.1:2526",
        EMAIL_FROM: "EVENTRA Sandbox <events@eventra.test>",
      },
    },
  ],
});
