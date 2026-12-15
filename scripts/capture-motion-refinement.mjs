import { randomBytes, randomUUID } from "node:crypto";
import { spawn, spawnSync } from "node:child_process";
import { mkdir } from "node:fs/promises";
import { createServer } from "node:net";
import path from "node:path";
import { chromium } from "@playwright/test";
import { createEmptyTestDatabase } from "./database-safety.mjs";

const origin = "http://127.0.0.1:3217";
await new Promise((resolve, reject) => {
  const probe = createServer();
  probe.once("error", reject);
  probe.listen(3217, "127.0.0.1", () => probe.close((error) => error ? reject(error) : resolve()));
});
const database = `file:./eventra-motion-evidence-${randomUUID()}.db`;
await createEmptyTestDatabase(database, "eventra-motion-evidence-");
const env = {
  ...process.env,
  DATABASE_URL: database,
  DIRECT_URL: database,
  AUTH_SECRET: randomBytes(48).toString("base64url"),
  NEXT_PUBLIC_APP_URL: origin,
  TRUSTED_PROXY_IP_HEADER: "x-real-ip",
  EVENTRA_ALLOW_INSECURE_LOCAL_TICKETS: "1",
  SMTP_URL: "",
  RESEND_API_KEY: "",
  EMAIL_FROM: "",
  NODE_ENV: "production",
};
const prisma = path.resolve("node_modules/prisma/build/index.js");
const migration = spawnSync(process.execPath, [prisma, "migrate", "deploy"], { env, encoding: "utf8" });
if (migration.status !== 0) throw new Error(migration.stderr || migration.stdout);
const server = spawn(process.execPath, [
  path.resolve("node_modules/next/dist/bin/next"), "start", "--hostname", "127.0.0.1", "--port", "3217",
], { env, stdio: "pipe" });
let log = "";
for (const stream of [server.stdout, server.stderr]) stream.on("data", (chunk) => { log += chunk; });
let browser;
try {
  let ready = false;
  for (let attempt = 0; attempt < 60; attempt++) {
    if (server.exitCode !== null) throw new Error(log);
    try { ready = (await fetch(origin)).ok; } catch { /* Starting. */ }
    if (ready) break;
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  if (!ready) throw new Error("Local evidence server did not start.");
  const directory = path.resolve("docs/motion-refinement-evidence/after");
  await mkdir(directory, { recursive: true });
  browser = await chromium.launch();
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    recordVideo: { dir: path.resolve("tmp/motion-video"), size: { width: 1280, height: 800 } },
  });
  const page = await context.newPage();
  const video = page.video();
  await page.goto(origin);
  await page.waitForTimeout(2200);
  await page.screenshot({ path: path.join(directory, "home.png") });
  await page.goto(origin + "/login");
  await page.getByRole("heading", { name: "Welcome back." }).waitFor();
  await page.waitForTimeout(700);
  await page.screenshot({ path: path.join(directory, "login.png") });
  const signup = await context.request.post(origin + "/api/auth/register", {
    headers: { Origin: origin, "x-real-ip": "127.0.0.1" },
    data: {
      name: "Motion evidence studio", email: `evidence-${randomUUID()}@example.test`,
      phone: "+1 415 555 0100", password: `Evidence-${randomUUID()}!`,
    },
  });
  if (signup.status() !== 201) throw new Error(`Signup failed with ${signup.status()}`);
  await page.goto(origin + "/dashboard");
  await page.getByRole("heading", { name: "Make it a moment." }).waitFor();
  await page.waitForTimeout(700);
  await page.screenshot({ path: path.join(directory, "dashboard.png"), fullPage: true });
  await page.goto(origin + "/templates");
  await page.getByRole("button", { name: "Scroll stack" }).click();
  await page.waitForTimeout(500);
  await page.screenshot({ path: path.join(directory, "templates.png") });
  await context.close();
  await video?.saveAs(path.join(directory, "home-login-workspace.webm"));
} finally {
  await browser?.close();
  server.kill();
}
