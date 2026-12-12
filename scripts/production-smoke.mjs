import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";
import { spawn, spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdir, readdir, writeFile } from "node:fs/promises";
import { createServer } from "node:net";
import path from "node:path";
import { chromium } from "@playwright/test";
import { assertUniqueTestDatabase, createEmptyTestDatabase } from "./database-safety.mjs";

const port = 3200;
const origin = `http://127.0.0.1:${port}`;
const smtpPort = await findAvailableLoopbackPort();
const databaseUrl = `file:./eventra-production-smoke-${randomUUID()}.db`;
const databasePath = assertUniqueTestDatabase(databaseUrl, "eventra-production-smoke-");
assert.ok(existsSync(path.join(process.cwd(), ".next", "BUILD_ID")), "Run npm run build before the production smoke.");
await new Promise((resolve, reject) => {
  const probe = createServer();
  probe.once("error", (error) => reject(new Error(`Local smoke port ${port} is unavailable: ${error.message}`)));
  probe.listen(port, "127.0.0.1", () => probe.close((error) => error ? reject(error) : resolve()));
});

const env = {
  ...process.env,
  DATABASE_URL: databaseUrl,
  NODE_ENV: "production",
  AUTH_SECRET: randomBytes(48).toString("base64url"),
  NEXT_PUBLIC_APP_URL: origin,
  EVENTRA_ALLOW_INSECURE_LOCAL_TICKETS: "1",
  EVENTRA_PRODUCTION_SMOKE: "1",
  EVENTRA_SMOKE_URL: origin,
  TRUSTED_PROXY_IP_HEADER: "x-real-ip",
  SMTP_URL: `smtp://127.0.0.1:${smtpPort}`,
  EMAIL_FROM: "EVENTRA Sandbox <events@eventra.test>",
  PORT: String(port),
};
await createEmptyTestDatabase(databaseUrl, "eventra-production-smoke-");
const prismaCli = path.join(process.cwd(), "node_modules", "prisma", "build", "index.js");
const migration = spawnSync(process.execPath, [prismaCli, "migrate", "deploy"], { cwd: process.cwd(), env, encoding: "utf8" });
if (migration.status !== 0)
  throw new Error(`Isolated production-smoke migration failed:\n${migration.stdout}\n${migration.stderr}`);
console.info(`Prepared isolated production smoke database: ${databasePath}`);

const nextCli = path.join(process.cwd(), "node_modules", "next", "dist", "bin", "next");
const emailSandboxCli = path.join(process.cwd(), "scripts", "email-sandbox.mjs");
const captureDirectory = path.resolve("work", "email-captures");
const beforeCaptures = await readdir(captureDirectory).catch(() => []);
let emailServerLog = "";
let emailServer;
let emailServerExit = Promise.resolve();
try {
  emailServer = spawn(process.execPath, [emailSandboxCli], {
    cwd: process.cwd(),
    env: { ...process.env, EVENTRA_SMTP_PORT: String(smtpPort) },
    stdio: ["ignore", "pipe", "pipe"],
  });
  emailServerExit = new Promise((resolve) => emailServer.once("exit", resolve));
  captureChildOutput(emailServer, (text) => {
    emailServerLog = (emailServerLog + text).slice(-6000);
  });
  await waitForPort(smtpPort, emailServer, () => emailServerLog);
} catch (error) {
  await stopChild(emailServer, emailServerExit);
  throw error;
}

const server = spawn(process.execPath, [nextCli, "start", "--hostname", "127.0.0.1", "--port", String(port)], {
  cwd: process.cwd(), env, stdio: ["ignore", "pipe", "pipe"],
});
let serverLog = "";
for (const stream of [server.stdout, server.stderr])
  stream?.on("data", (chunk) => { serverLog = (serverLog + chunk.toString()).slice(-8000); });
const serverExit = new Promise((resolve) => server.once("exit", resolve));
let serverReady = false;
for (let attempt = 0; attempt < 40; attempt++) {
  if (server.exitCode !== null) break;
  try {
    const response = await fetch(origin, { signal: AbortSignal.timeout(1200) });
    if (response.ok) { serverReady = true; break; }
  } catch { /* The local server is still starting. */ }
  await new Promise((resolve) => setTimeout(resolve, 500));
}
if (!serverReady) {
  await stopChild(server, serverExit);
  await stopChild(emailServer, emailServerExit);
  throw new Error(`Local production server did not become ready.\n${serverLog.replace(/[A-Za-z0-9_-]{43}/g, "[TOKEN]")}`);
}
console.info(`Local production server ready at ${origin}.`);

const output = path.resolve("outputs", `eventra-production-smoke-${new Date().toISOString().replace(/[:.]/g, "-")}-${randomUUID()}`);
await mkdir(output, { recursive: true });
let browser;
let context;
const headers = { Origin: origin, "x-real-ip": "127.0.0.1" };

async function json(response, expectedStatus, label) {
  if (response.status() !== expectedStatus)
    throw new Error(`${label}: expected HTTP ${expectedStatus}, got ${response.status()} ${await response.text()}`);
  return response.json();
}

try {
  browser = await chromium.launch({ headless: true });
  context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
  const email = `production-smoke-${randomUUID()}@example.test`;
  const password = `Smoke-${randomUUID()}-Only!`;
  const account = await json(await context.request.post(`${origin}/api/auth/register`, {
    headers,
    data: {
      name: "EVENTRA Production Smoke",
      email,
      phone: "+1 415 555 0133",
      password,
    },
  }), 201, "organization signup");
  assert.ok(account.organization.id);

  const start = new Date(Date.now() + 48 * 60 * 60 * 1000);
  const end = new Date(start.getTime() + 90 * 60 * 1000);
  const eventResult = await json(await context.request.post(`${origin}/api/events`, {
    headers,
    data: {
      name: "Production Smoke Gathering",
      description: "A local production-build workflow check.",
      category: "Community",
      venue: "Smoke Test Hall",
      mode: "In person",
      organizerName: "EVENTRA Production Smoke",
      organizerEmail: "host@example.test",
      organizerPhone: "+1 415 555 0133",
      startsAt: start.toISOString(),
      endsAt: end.toISOString(),
      timeZone: "Asia/Kolkata",
      capacity: 4,
      bannerUrl: "",
      logoUrl: "",
      themeColor: "#b8fc68",
      pageConfig: {
        template: "editorial",
        headline: "Meet here, make something matter.",
        highlights: ["One evening together"],
        sections: ["About the event", "Schedule", "Photo gallery", "Promotional video"],
        content: { "About the event": "Production mode, isolated test records." },
        structuredSections: {
          "Schedule": {
            kind: "schedule",
            items: [{ id: "agenda-item", title: "Production workflow showcase", startTime: "19:00", endTime: "19:30", stage: "Smoke stage" }],
            alignment: "left", background: "default", spacing: "comfortable", galleryLayout: "masonry", visible: true,
          },
          "Photo gallery": {
            kind: "gallery",
            items: [],
            alignment: "left", background: "default", spacing: "comfortable", galleryLayout: "masonry", visible: true,
          },
          "Promotional video": {
            kind: "video",
            items: [{ id: "promo-film", videoUrl: "https://youtu.be/dQw4w9WgXcQ", caption: "A published video link." }],
            alignment: "left", background: "default", spacing: "comfortable", galleryLayout: "masonry", visible: true,
          },
        },
      },
      formConfig: [
        { id: "attendee-name", label: "Full name", type: "text", required: true, options: [], identityRole: "name" },
        { id: "attendee-email", label: "Email address", type: "email", required: true, options: [], identityRole: "email" },
      ],
      tickets: [{ name: "General admission", capacity: 4 }],
    },
  }), 201, "event creation");
  const eventId = eventResult.event.id;
  const eventDetails = await json(await context.request.get(`${origin}/api/events/${eventId}`, { headers }), 200, "event details");
  const publish = await json(await context.request.post(`${origin}/api/events/${eventId}/publish`, {
    headers,
    data: { published: true },
  }), 200, "publish");
  assert.equal(publish.event.isPublished, true);

  const eventPage = await context.newPage();
  await eventPage.goto(`${origin}/event/${eventDetails.event.slug}`, { waitUntil: "networkidle" });
  assert.equal(await eventPage.locator('.public-section[data-section-name="Schedule"] .landing-schedule-item').count(), 1);
  assert.match(await eventPage.locator('.public-section[data-section-name="Schedule"]').innerText(), /Production workflow showcase/);
  assert.equal(await eventPage.locator('.public-section[data-section-name="Photo gallery"] h2').count(), 1);
  assert.equal(await eventPage.locator('.public-section[data-section-name="Promotional video"] .event-video-poster').count(), 1);
  await eventPage.screenshot({ path: path.join(output, "public-event-desktop.png"), fullPage: true });
  await eventPage.setViewportSize({ width: 390, height: 844 });
  const mobileWidth = await eventPage.evaluate(() => document.documentElement.scrollWidth);
  assert.ok(mobileWidth <= 391, `Public page overflows mobile width (${mobileWidth}px).`);
  await eventPage.screenshot({ path: path.join(output, "public-event-mobile.png"), fullPage: true });

  const ticket = eventDetails.event.tickets[0];
  const registrationResult = await json(await context.request.post(`${origin}/api/public/events/${eventDetails.event.slug}/register`, {
    headers: { ...headers, "Idempotency-Key": randomUUID() },
    data: { ticketId: ticket.id, answers: { "attendee-name": "Production Smoke Attendee", "attendee-email": `attendee-${randomUUID()}@example.test` } },
  }), 201, "public registration");
  assert.notEqual(registrationResult.registration.emailStatus, "failed");
  assert.notEqual(registrationResult.registration.emailStatus, "skipped");

  const reference = registrationResult.registration.reference;
  const confirmationToken = registrationResult.registration.confirmationToken;
  assert.match(reference, /^EV-[A-F0-9-]{36}$/);
  assert.match(confirmationToken, /^[A-Za-z0-9_-]{43}$/);
  assert.equal(registrationResult.registration.publicId, undefined);
  assert.equal(registrationResult.registration.verificationToken, undefined);
  assert.equal(registrationResult.registration.ticketDownloadToken, undefined);
  await eventPage.goto(`${origin}/confirmation/${confirmationToken}`, { waitUntil: "networkidle" });
  assert.match(await eventPage.locator("body").innerText(), /Your place is confirmed/);
  await eventPage.screenshot({ path: path.join(output, "registration-confirmation.png"), fullPage: true });
  const verificationToken = await eventPage.locator("img[data-verification-token]").getAttribute("data-verification-token");
  assert.match(verificationToken ?? "", /^[A-Za-z0-9_-]{43}$/);
  const downloadPath = await eventPage.getByRole("link", { name: "Download ticket" }).getAttribute("href");
  assert.ok(downloadPath);
  const downloadPathToken = new URL(downloadPath, origin).pathname.split("/").at(-1);
  assert.match(downloadPathToken ?? "", /^[A-Za-z0-9_-]{43}$/);
  assert.equal((await context.request.get(`${origin}/confirmation/${reference}`, { headers })).status(), 404, "printed registration reference must not grant confirmation access");
  assert.equal((await context.request.get(`${origin}/confirmation/${verificationToken}`, { headers })).status(), 404, "QR verification token must not grant confirmation access");
  assert.equal((await context.request.get(`${origin}/confirmation/${downloadPathToken}`, { headers })).status(), 404, "PDF download token must not grant confirmation access");
  assert.notEqual(downloadPathToken, confirmationToken);
  assert.notEqual(downloadPathToken, verificationToken);
  assert.notEqual(downloadPathToken, reference);
  assert.equal((await context.request.get(`${origin}/api/tickets/download/${reference}`, { headers })).status(), 404, "printed reference must not grant PDF access");
  assert.equal((await context.request.get(`${origin}/api/tickets/download/${confirmationToken}`, { headers })).status(), 404, "confirmation token must not grant PDF access");
  assert.equal((await context.request.get(`${origin}/api/tickets/download/${verificationToken}`, { headers })).status(), 404, "QR token must not grant PDF access");
  const pdfResponse = await context.request.get(new URL(downloadPath, origin).toString(), { headers });
  assert.equal(pdfResponse.status(), 200, "ticket download");
  const pdf = Buffer.from(await pdfResponse.body());
  assert.equal(pdf.subarray(0, 5).toString("ascii"), "%PDF-");
  await writeFile(path.join(output, "production-smoke-ticket.pdf"), pdf);

  const verification = await json(await context.request.get(`${origin}/api/tickets/verify/${verificationToken}`, { headers }), 200, "QR verification");
  assert.deepEqual(verification, { valid: true });
  const wrongDownload = await context.request.get(`${origin}/api/tickets/download/${verificationToken}`, { headers });
  assert.equal(wrongDownload.status(), 404, "verification token must not authorize PDF download");

  const analytics = await json(await context.request.get(`${origin}/api/events/${eventId}/analytics?range=all`, { headers }), 200, "registration analytics API");
  assert.equal(analytics.registrationsAllTime, 1);
  assert.equal(analytics.remainingSeats, 3);

  const afterCaptures = await readdir(captureDirectory).catch(() => []);
  assert.ok(afterCaptures.length > beforeCaptures.length, "local SMTP capture should record the production-build confirmation email");
  if (process.env.EVENTRA_PROFILE === "1") {
    const { profile } = await import("./profile-production.mjs");
    await profile({ browser, origin, email, password, eventId, slug: eventDetails.event.slug, output });
  }
  await eventPage.close();
  console.log(JSON.stringify({
    result: "passed",
    mode: "local production build",
    outputs: output,
    ticketBytes: pdf.byteLength,
    emailStatus: registrationResult.registration.emailStatus,
    analyticsRegistrations: analytics.registrationsAllTime,
    referenceConfirmationDownloadAndQrCredentialsSeparated: true,
  }, null, 2));
} finally {
  await context?.close();
  await browser?.close();
  if (server.exitCode === null) {
    await stopChild(server, serverExit);
  }
  await stopChild(emailServer, emailServerExit);
}

async function findAvailableLoopbackPort() {
  const probe = createServer();
  await new Promise((resolve, reject) => {
    probe.once("error", reject);
    probe.listen(0, "127.0.0.1", resolve);
  });
  const address = probe.address();
  if (!address || typeof address === "string") throw new Error("Could not reserve a loopback SMTP port.");
  await new Promise((resolve, reject) => probe.close((error) => error ? reject(error) : resolve()));
  return address.port;
}

async function waitForPort(portNumber, child, getLog) {
  for (let attempt = 0; attempt < 80; attempt += 1) {
    if (child.exitCode !== null) break;
    const bound = await new Promise((resolve) => {
      const probe = createServer();
      probe.once("error", (error) => resolve(error.code === "EADDRINUSE"));
      probe.listen(portNumber, "127.0.0.1", () => probe.close(() => resolve(false)));
    });
    if (bound) return;
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error(`Local email sandbox failed to start. ${getLog()}`);
}

function captureChildOutput(child, append) {
  for (const stream of [child.stdout, child.stderr])
    stream?.on("data", (chunk) => append(chunk.toString()));
}

async function stopChild(child, exitPromise) {
  if (!child || child.exitCode !== null) return;
  if (process.platform === "win32" && child.pid)
    spawnSync("taskkill", ["/PID", String(child.pid), "/T", "/F"], { stdio: "ignore" });
  else child.kill("SIGTERM");
  await Promise.race([exitPromise, new Promise((resolve) => setTimeout(resolve, 3000))]);
}
