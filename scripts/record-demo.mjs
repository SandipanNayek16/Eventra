import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";
import { spawn, spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdir, rename, readdir, rm } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";
import { assertUniqueTestDatabase, createEmptyTestDatabase } from "./database-safety.mjs";

const port = 3200;
const origin = `http://127.0.0.1:${port}`;
const databaseUrl = `file:./eventra-demo-recording-${randomUUID()}.db`;
const databasePath = assertUniqueTestDatabase(databaseUrl, "eventra-demo-recording-");
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const output = path.join(root, "outputs", "eventra-demo-v6");
const videoPath = path.join(root, "docs", "demo", "eventra-demo-v6.webm");
const email = `reviewer-${randomUUID()}@example.test`;
const password = `Eventra-Local-Review-${randomUUID()}!`;
assert.ok(existsSync(path.join(root, ".next", "BUILD_ID")), "Run npm run build before recording the demo.");
await mkdir(output, { recursive: true });
await mkdir(path.dirname(videoPath), { recursive: true });

await new Promise((resolve, reject) => {
  const probe = spawnSync(process.execPath, ["-e", `const n=require('node:net');const s=n.createServer();s.once('error',e=>process.exit(e.code==='EADDRINUSE'?2:1));s.listen(${port},'127.0.0.1',()=>s.close(()=>process.exit(0)))`], { encoding: "utf8" });
  if (probe.status === 0) resolve();
  else reject(new Error(probe.status === 2 ? `Demo port ${port} is already in use.` : `Could not check demo port ${port}.`));
});

const env = {
  ...process.env,
  DATABASE_URL: databaseUrl,
  NODE_ENV: "production",
  AUTH_SECRET: randomBytes(48).toString("base64url"),
  NEXT_PUBLIC_APP_URL: origin,
  EVENTRA_ALLOW_INSECURE_LOCAL_TICKETS: "1",
  TRUSTED_PROXY_IP_HEADER: "x-real-ip",
  SMTP_URL: "smtp://127.0.0.1:2525",
  EMAIL_FROM: "EVENTRA Sandbox <events@eventra.test>",
  PORT: String(port),
};
await createEmptyTestDatabase(databaseUrl, "eventra-demo-recording-");
const prismaCli = path.join(root, "node_modules", "prisma", "build", "index.js");
const migration = spawnSync(process.execPath, [prismaCli, "migrate", "deploy"], { cwd: root, env, encoding: "utf8" });
if (migration.status !== 0) throw new Error(`Isolated demo migration failed:\n${migration.stdout}\n${migration.stderr}`);

const nextCli = path.join(root, "node_modules", "next", "dist", "bin", "next");
const server = spawn(process.execPath, [nextCli, "start", "--hostname", "127.0.0.1", "--port", String(port)], { cwd: root, env, stdio: ["ignore", "pipe", "pipe"] });
let serverLog = "";
for (const stream of [server.stdout, server.stderr]) stream?.on("data", chunk => { serverLog = (serverLog + chunk.toString()).slice(-6000); });
const serverExit = new Promise(resolve => server.once("exit", resolve));
let ready = false;
for (let attempt = 0; attempt < 40; attempt++) {
  if (server.exitCode !== null) break;
  try {
    const response = await fetch(origin, { signal: AbortSignal.timeout(1000) });
    if (response.ok) { ready = true; break; }
  } catch { /* Wait for the local production server. */ }
  await new Promise(resolve => setTimeout(resolve, 500));
}
if (!ready) throw new Error(`Local production server did not become ready.\n${serverLog}`);

let browser;
let context;
try {
  browser = await chromium.launch({ headless: true });
  const setup = await browser.newContext();
  const headers = { Origin: origin, "x-real-ip": "127.0.0.1" };
  const signup = await setup.request.post(`${origin}/api/auth/register`, { headers, data: { name: "North Studio", email, phone: "+1 415 555 0133", password } });
  assert.equal(signup.status(), 201, await signup.text());
  const startsAt = new Date(Date.now() + 7 * 86400000);
  const eventName = "The Field Notes Assembly";
  const create = await setup.request.post(`${origin}/api/events`, { headers, data: {
    name: eventName,
    description: "An evening for people shaping what comes next.",
    category: "Design",
    venue: "North Hall",
    mode: "In person",
    organizerName: "North Studio",
    organizerEmail: email,
    organizerPhone: "+1 415 555 0133",
    startsAt: startsAt.toISOString(),
    endsAt: new Date(startsAt.getTime() + 3 * 3600000).toISOString(),
    timeZone: "Asia/Kolkata",
    capacity: 80,
    themeColor: "#b8fc68",
    pageConfig: {
      template: "editorial",
      headline: "A gathering worth remembering.",
      highlights: ["Ideas in good company", "One evening together"],
      sections: ["About the event", "Schedule", "Speakers & guests", "Photo gallery", "Promotional video", "Venue details", "FAQs"],
      content: { "About the event": "A place to meet and make something matter.", "Venue details": "North Hall, 1 Main Street" },
      structuredSections: {
        "Schedule": { kind: "schedule", items: [{ id: "opening", title: "Opening conversation", startTime: "18:30", endTime: "19:15", speaker: "Avery North", description: "A conversation about thoughtful design.", stage: "Main Hall" }], alignment: "left", background: "default", spacing: "comfortable", galleryLayout: "masonry", visible: true },
        "Speakers & guests": { kind: "speakers", items: [{ id: "avery", name: "Avery North", designation: "Creative Director", organization: "North Studio", biography: "Avery brings people and ideas together." }], alignment: "left", background: "default", spacing: "comfortable", galleryLayout: "masonry", visible: true },
        "Photo gallery": { kind: "gallery", items: [], alignment: "left", background: "default", spacing: "comfortable", galleryLayout: "masonry", visible: true },
        "Promotional video": { kind: "video", items: [{ id: "trailer", videoUrl: "https://youtu.be/dQw4w9WgXcQ", caption: "A glimpse of the gathering." }], alignment: "left", background: "default", spacing: "comfortable", galleryLayout: "masonry", visible: true },
      },
    },
    formConfig: [
      { id: "attendee-name", label: "Full name", type: "text", required: true, options: [], identityRole: "name", rules: { minLength: 2, maxLength: 80 } },
      { id: "attendee-email", label: "Email address", type: "email", required: true, options: [], identityRole: "email" },
      { id: "role", label: "What brings you here?", type: "select", required: false, options: ["Design", "Technology", "Community"] },
    ],
    tickets: [{ name: "General admission", capacity: 80 }],
  } });
  assert.equal(create.status(), 201, await create.text());
  const { event: createdEvent } = await create.json();
  const detailsResponse = await setup.request.get(`${origin}/api/events/${createdEvent.id}`, { headers });
  assert.equal(detailsResponse.status(), 200, await detailsResponse.text());
  const { event } = await detailsResponse.json();
  const publish = await setup.request.post(`${origin}/api/events/${event.id}/publish`, { headers, data: { published: true } });
  assert.equal(publish.status(), 200, await publish.text());
  const ticketId = event.tickets[0].id;
  const seededRegistration = await setup.request.post(`${origin}/api/public/events/${event.slug}/register`, {
    headers: { ...headers, "Idempotency-Key": randomUUID() },
    data: { ticketId, answers: { "attendee-name": "Jordan Lee", "attendee-email": "jordan@example.test", role: "Design" } },
  });
  assert.equal(seededRegistration.status(), 201, await seededRegistration.text());
  await setup.close();

  context = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1, reducedMotion: "reduce", recordVideo: { dir: output, size: { width: 1440, height: 900 } }, acceptDownloads: true, extraHTTPHeaders: { "x-real-ip": "127.0.0.1" } });
  const page = await context.newPage();
  page.setDefaultTimeout(12000);
  await page.goto(origin, { waitUntil: "networkidle" });
  await caption(page, "EVENTRA", "From first impression to a live event page.");
  await hold(9);
  await page.evaluate(() => window.scrollTo({ top: window.innerHeight * 0.8, behavior: "smooth" }));
  await hold(8);

  await page.goto(`${origin}/login`, { waitUntil: "networkidle" });
  await caption(page, "01 / YOUR WORKSPACE", "A focused home for the people bringing an event together.");
  await page.getByLabel("Work email").fill(email);
  await page.getByLabel("Password").fill(password);
  await hold(5);
  await page.getByRole("button", { name: "Sign in to Eventra" }).click();
  await page.waitForURL("**/dashboard");
  await page.getByRole("heading", { name: "Good things start here." }).waitFor();
  await caption(page, "02 / DASHBOARD", "Events, activity and registration performance at a glance.");
  await hold(12);

  await page.goto(`${origin}/events/${event.id}`, { waitUntil: "networkidle" });
  await page.getByRole("heading", { name: "Shape your event." }).waitFor();
  await caption(page, "03 / THE PAGE BUILDER", "Compose the story, structure and details on one responsive canvas.");
  await hold(10);
  await page.locator(".builder-section-select").filter({ hasText: "Schedule" }).click();
  await hold(9);
  await page.getByRole("button", { name: "Mobile viewport" }).click();
  await hold(8);
  await page.getByRole("button", { name: "Desktop viewport" }).click();
  await openSectionPalette(page);
  await page.getByRole("button", { name: "Image gallery section" }).click();
  await hold(9);
  await openSectionPalette(page);
  await page.getByRole("button", { name: "Promotional video section" }).click();
  await hold(9);
  await page.getByRole("tab", { name: /Registration form/ }).click();
  await caption(page, "04 / FORM BUILDER", "Build an attendee form with useful constraints and readable feedback.");
  await hold(15);

  await page.goto(`${origin}/event/${event.slug}`, { waitUntil: "networkidle" });
  await page.locator("[data-landing-template] .public-hero h1").waitFor();
  await caption(page, "05 / PUBLIC EXPERIENCE", "The published page uses the same renderer as the editor preview.");
  await hold(12);
  await page.evaluate(() => window.scrollTo({ top: window.innerHeight, behavior: "smooth" }));
  await hold(10);
  await page.evaluate(() => window.scrollTo({ top: window.innerHeight * 1.8, behavior: "smooth" }));
  await hold(8);
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: "smooth" }));
  await page.locator('.public-form input[type="text"]').fill("Taylor Morgan");
  await page.locator('.public-form input[type="email"]').fill("taylor@example.test");
  const submitResponse = page.waitForResponse(response => response.url().includes(`/api/public/events/${event.slug}/register`) && response.request().method() === "POST");
  await caption(page, "06 / REGISTRATION", "A short, validated flow reserves the attendee's selected place.");
  await hold(6);
  await page.getByRole("button", { name: "Complete free registration" }).click();
  await submitResponse;
  await page.waitForURL(/\/confirmation\//);
  await page.getByRole("heading", { name: "Your place is confirmed." }).waitFor();
  await caption(page, "07 / TICKET", "Private confirmation and download credentials stay separate from QR verification.");
  await hold(14);
  const download = page.waitForEvent("download");
  await page.getByRole("link", { name: "Download ticket" }).click();
  const ticketDownload = await download;
  await ticketDownload.saveAs(path.join(output, "sample-ticket.pdf"));
  await hold(8);

  await page.goto(`${origin}/events/${event.id}/analytics`, { waitUntil: "networkidle" });
  await page.getByRole("heading", { name: event.name }).waitFor();
  await caption(page, "08 / ANALYTICS", "Real registration counts, ticket mix and capacity with an accessible data view.");
  await hold(12);
  const dataDisclosure = page.locator(".analytics-data-table summary");
  if (await dataDisclosure.count()) await dataDisclosure.click();
  await hold(9);
  await page.goto(`${origin}/events/${event.id}/participants`, { waitUntil: "networkidle" });
  await caption(page, "09 / PARTICIPANTS", "Review attendee responses and export a formula-safe CSV.");
  await hold(12);
  await page.goto(`${origin}/dashboard`, { waitUntil: "networkidle" });
  await caption(page, "EVENTRA", "Create a gathering worth remembering.");
  await hold(8);

  const rawVideoPath = await page.video().path();
  await context.close();
  context = undefined;
  const oldVideos = (await readdir(output)).filter(name => name.endsWith(".webm") && name !== path.basename(rawVideoPath));
  for (const oldVideo of oldVideos) await rm(path.join(output, oldVideo), { force: true });
  await rm(videoPath, { force: true });
  await rename(rawVideoPath, videoPath);
  console.info(JSON.stringify({ result: "recorded", durationTargetSeconds: 190, video: videoPath, ticket: path.join(output, "sample-ticket.pdf"), isolatedDatabase: databasePath, signup: email }, null, 2));
} finally {
  await context?.close();
  await browser?.close();
  if (server.exitCode === null) {
    if (process.platform === "win32" && server.pid) spawnSync("taskkill", ["/PID", String(server.pid), "/T", "/F"], { stdio: "ignore" });
    else server.kill("SIGTERM");
    await Promise.race([serverExit, new Promise(resolve => setTimeout(resolve, 3000))]);
  }
}

async function caption(page, title, text) {
  await page.evaluate(({ title, text }) => {
    let node = document.querySelector("[data-eventra-demo-caption]");
    if (!node) {
      node = document.createElement("aside");
      node.setAttribute("data-eventra-demo-caption", "");
      node.style.cssText = "position:fixed;z-index:2147483647;left:28px;bottom:24px;max-width:590px;padding:14px 18px;background:rgba(19,28,24,.94);color:#f3f1e9;border-left:2px solid #b8fc68;font:500 14px/1.4 Arial,sans-serif;box-shadow:0 8px 32px rgba(0,0,0,.18);pointer-events:none;transition:opacity .25s ease";
      document.body.append(node);
    }
    node.innerHTML = `<strong style="display:block;margin-bottom:3px;color:#b8fc68;letter-spacing:.12em;font-size:10px;text-transform:uppercase">${title}</strong><span>${text}</span>`;
  }, { title, text });
}

function hold(seconds) {
  return new Promise(resolve => setTimeout(resolve, seconds * 1000));
}

async function openSectionPalette(page) {
  const menu = page.locator("details.builder-add-menu");
  if (!(await menu.evaluate(element => element.open))) await menu.locator("summary").click();
}
