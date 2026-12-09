import { defineConfig, devices } from "@playwright/test";
import { randomUUID } from "node:crypto";

const testDatabaseUrl = `file:./eventra-e2e-${randomUUID()}.db`;
process.env.EVENTRA_E2E_DATABASE_URL = testDatabaseUrl;

const testEnv = {
  DATABASE_URL: testDatabaseUrl,
  EVENTRA_E2E_DATABASE_URL: testDatabaseUrl,
  AUTH_SECRET: "eventra-playwright-only-secret-do-not-use-outside-tests",
  NEXT_PUBLIC_APP_URL: "http://127.0.0.1:3100",
  EVENTRA_ENABLE_TEST_HOOKS: "1",
  SMTP_URL: "smtp://127.0.0.1:2525",
  EMAIL_FROM: "EVENTRA Sandbox <events@eventra.test>",
};

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: "list",
  use: {
    ...devices["Desktop Chrome"],
    baseURL: "http://127.0.0.1:3100",
    trace: "retain-on-failure",
  },
  globalSetup: "./scripts/playwright-global-setup.ts",
  webServer: {
    command: "npm run dev -- --hostname 127.0.0.1 --port 3100",
    url: "http://127.0.0.1:3100",
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
    env: testEnv,
  },
});
