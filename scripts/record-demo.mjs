import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";
import { spawn, spawnSync } from "node:child_process";
import { createServer } from "node:net";
import {
  mkdir,
  readFile,
  readdir,
  rename,
  rm,
  stat,
  writeFile,
} from "node:fs/promises";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import sharp from "sharp";
import { chromium } from "@playwright/test";
import {
  assertUniqueTestDatabase,
  createEmptyTestDatabase,
} from "./database-safety.mjs";

const port = 3200;
const origin = `http://127.0.0.1:${port}`;
const databaseUrl = `file:./eventra-final-demo-${randomUUID()}.db`;
const databasePath = assertUniqueTestDatabase(
  databaseUrl,
  "eventra-final-demo-",
);
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const output = path.join(root, "outputs", "eventra-final-demo");
const evidenceDir = path.join(output, "evidence");
const captureDirectory = path.join(root, "work", "email-captures");
const videoPath = path.join(root, "docs", "demo", "eventra-final-demo.webm");
const signupEmail = `review-${randomUUID().slice(0, 12)}@example.test`;
const signupPassword = `Eventra-Local-Review-${randomUUID()}!`;
const eventName = "The Night Garden Assembly";
const attendeeName = "Maya Chen";
const attendeeEmail = "maya.chen@example.test";
const pageWidth = 1920;
const pageHeight = 1080;
const timestamps = [];
const pageErrors = [];
const consoleErrors = [];
const httpErrors = [];
const appRequestFailures = [];
let captureStartedAt = 0;
let server;
let emailServer;
let browser;
let context;
let serverLog = "";
let emailServerLog = "";

await mkdir(output, { recursive: true });
await mkdir(evidenceDir, { recursive: true });
await mkdir(path.dirname(videoPath), { recursive: true });
await mkdir(captureDirectory, { recursive: true });
await assertPortAvailable(2525, "local SMTP capture");
await assertPortAvailable(port, "local EVENTRA demo server");

const bannerPath = path.join(output, "night-garden-banner.png");
const logoPath = path.join(output, "night-garden-logo.png");
await createDemoAssets(bannerPath, logoPath);

const env = {
  ...process.env,
  DATABASE_URL: databaseUrl,
  NODE_ENV: "development",
  AUTH_SECRET: randomBytes(48).toString("base64url"),
  NEXT_PUBLIC_APP_URL: origin,
  TRUSTED_PROXY_IP_HEADER: "x-real-ip",
  SMTP_URL: "smtp://127.0.0.1:2525",
  EMAIL_FROM: "EVENTRA Sandbox <events@eventra.test>",
  CLOUDINARY_CLOUD_NAME: "",
  CLOUDINARY_API_KEY: "",
  CLOUDINARY_API_SECRET: "",
  RESEND_API_KEY: "",
  EVENTRA_TEST_EMAIL_TRANSPORT: "",
  PORT: String(port),
};

await createEmptyTestDatabase(databaseUrl, "eventra-final-demo-");
const prismaCli = path.join(root, "node_modules", "prisma", "build", "index.js");
const migration = spawnSync(
  process.execPath,
  [prismaCli, "migrate", "deploy"],
  { cwd: root, env, encoding: "utf8" },
);
if (migration.status !== 0)
  throw new Error(
    `Isolated demo migration failed:\n${migration.stdout}\n${migration.stderr}`,
  );

const nextCli = path.join(root, "node_modules", "next", "dist", "bin", "next");
const emailSandbox = path.join(root, "scripts", "email-sandbox.mjs");
let serverExit = Promise.resolve();
let emailExit = Promise.resolve();

try {
  emailServer = spawn(process.execPath, [emailSandbox], {
    cwd: root,
    env,
    stdio: ["ignore", "pipe", "pipe"],
  });
  emailExit = new Promise((resolve) => emailServer.once("exit", resolve));
  captureChildOutput(emailServer, (text) => {
    emailServerLog = (emailServerLog + text).slice(-6000);
  });
  await waitForPort(2525, emailServer, () => emailServerLog);

  server = spawn(
    process.execPath,
    [nextCli, "dev", "--hostname", "127.0.0.1", "--port", String(port)],
    { cwd: root, env, stdio: ["ignore", "pipe", "pipe"] },
  );
  serverExit = new Promise((resolve) => server.once("exit", resolve));
  captureChildOutput(server, (text) => {
    serverLog = (serverLog + text).slice(-8000);
  });
  await waitForApp();
  browser = await chromium.launch({ headless: true });
  context = await browser.newContext({
    viewport: { width: pageWidth, height: pageHeight },
    deviceScaleFactor: 1,
    reducedMotion: "no-preference",
    recordVideo: {
      dir: output,
      size: { width: pageWidth, height: pageHeight },
    },
    acceptDownloads: true,
    extraHTTPHeaders: { "x-real-ip": "127.0.0.1" },
  });
  await context.addInitScript(installVisibleCursor);
  const page = await context.newPage();
  page.setDefaultTimeout(25_000);
  page.on("pageerror", (error) => pageErrors.push(scrub(error.message)));
  page.on("console", (message) => {
    if (message.type() === "error") {
      consoleErrors.push({
        message: scrub(message.text()),
        source: scrub(message.location().url || ""),
      });
    }
  });
  page.on("response", (response) => {
    if (response.status() >= 400) {
      httpErrors.push({
        status: response.status(),
        method: response.request().method(),
        resourceType: response.request().resourceType(),
        url: scrub(response.url()),
      });
    }
  });
  page.on("requestfailed", (request) => {
    if (request.url().startsWith(origin)) {
      const pathname = new URL(request.url()).pathname.replace(
        /(\/api\/tickets\/download\/)[^/]+/,
        "$1[redacted]",
      );
      appRequestFailures.push(
        `${pathname} · ${scrub(request.failure()?.errorText ?? "unknown failure")}`,
      );
    }
  });
  captureStartedAt = Date.now();

  // 1. Marketing homepage, motion, and scroll story.
  await page.goto(origin, { waitUntil: "domcontentloaded" });
  await page.locator(".hero h1").waitFor({ state: "visible" });
  await scene(
    page,
    "EVENTRA homepage and animation",
    "EVENTRA / FROM FIRST IMPRESSION TO FULL ROOM",
    "The brand reveal, live hero scene and scroll-led story set the tone.",
    9,
    "01-homepage",
  );
  await page.evaluate(() =>
    window.scrollTo({ top: window.innerHeight * 0.9, behavior: "smooth" }),
  );
  await hold(4);
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: "smooth" }));

  // 2. Create the organization through the actual signup form.
  await click(page.getByRole("link", { name: /Create your event/ }));
  await page.waitForURL("**/signup");
  await fill(page, page.getByLabel("Organization name"), "Northstar Assembly");
  await fill(page, page.getByLabel("Work email"), signupEmail);
  await fill(page, page.getByLabel("Phone"), "+1 415 555 0188");
  await fill(
    page,
    page.getByLabel(/What do you do/),
    "Independent gatherings for design, music and the city.",
  );
  await fill(page, page.getByLabel("Password"), signupPassword);
  await scene(
    page,
    "Organization signup",
    "01 / ORGANIZATION SIGNUP",
    "A new organization workspace is created from the signup form.",
    6,
    "02-signup",
  );
  await click(page.getByRole("button", { name: "Create workspace" }));
  await page.waitForURL("**/organization/settings?welcome=1");
  await page.getByRole("link", { name: "Overview" }).waitFor({ state: "visible" });
  await page.getByRole("link", { name: "Overview" }).click();
  await page.waitForURL("**/dashboard");
  await page.getByRole("heading", { name: "Good things start here." }).waitFor();
  await scene(
    page,
    "Organization dashboard",
    "02 / YOUR WORKSPACE",
    "The dashboard is ready for its first event.",
    6,
    "03-dashboard",
  );

  // 3. Create and configure the event through the visible editor.
  await click(page.getByRole("link", { name: /Create an event/ }));
  await page.waitForURL("**/events/new");
  await page.getByRole("heading", { name: "Start with the details." }).waitFor();
  await fill(page, page.locator("#event-name"), eventName);
  await fill(
    page,
    page.locator("#event-description"),
    "An evening for thoughtful people, vivid ideas and a little wonder.",
  );
  await fill(page, page.locator("#event-category"), "Design & culture");
  await fill(page, page.locator("#event-time-zone"), "Asia/Kolkata");
  await fill(page, page.locator("#event-venue"), "The Glasshouse · Bengaluru");
  await fill(page, page.locator("#event-organizer-name"), "Northstar Assembly");
  await fill(page, page.locator("#event-contact-email"), "hello@northstar.example");
  await fill(page, page.locator("#event-contact-phone"), "+1 415 555 0188");
  await scene(
    page,
    "Event details created",
    "03 / EVENT DETAILS",
    "The date, venue and organizer details are entered in the event editor.",
    4,
    "04-event-details",
  );

  // Local development mode stores these sanitized demo uploads on disk.
  await page.locator('[aria-label="Upload event banner"]').setInputFiles(bannerPath);
  await waitForInputValue(page, "#event-banner-url", "/api/uploads/");
  await page.locator('[aria-label="Upload event logo"]').setInputFiles(logoPath);
  await waitForInputValue(page, "#event-logo-url", "/api/uploads/");
  await scene(
    page,
    "Banner and logo uploaded",
    "04 / EVENT BRANDING",
    "The event banner and mark are uploaded through the owned-media controls.",
    4,
    "05-event-branding",
  );

  // 4. Templates, typography, section edits, and order are all browser actions.
  await page.getByRole("radio", { name: /Poster/ }).waitFor({ state: "visible" });
  await click(page.getByRole("radio", { name: /Poster/ }));
  await hold(1);
  await click(page.getByRole("radio", { name: /Minimal/ }));
  await hold(1);
  await click(page.getByRole("radio", { name: /Poster/ }));
  await select(page, page.getByLabel("Heading font"), "Space Grotesk Variable");
  await select(page, page.getByLabel("Body font"), "DM Sans Variable");
  await fill(page, page.getByLabel("Hero headline"), "An evening grown from good ideas.");
  await click(
    page.locator(".builder-section-select").filter({ hasText: "About the event" }),
  );
  await fill(
    page,
    page.getByLabel("Content", { exact: true }),
    "Gather under one roof for new perspectives, familiar faces and an unexpected spark.",
  );
  await click(page.getByRole("button", { name: "Move About the event down" }));
  await scene(
    page,
    "Template, typography and section order",
    "05 / SHAPE THE PAGE",
    "Choose a distinct template, tune the type, edit the story and reorder the page.",
    8,
    "06-page-design",
  );

  // 5. Add a required custom question and show its live validation rule.
  await click(page.getByRole("tab", { name: /Registration form/ }));
  await click(
    page.locator(".builder-field-palette button").filter({ hasText: "Short text" }),
  );
  await fill(page, page.getByLabel("Question label"), "Dietary note");
  await fill(page, page.getByLabel("Minimum characters"), "3");
  await fill(page, page.getByLabel("Maximum characters"), "80");
  const required = page.getByLabel(/Required field/);
  if (!(await required.isChecked())) await click(required);
  await fill(page, page.locator(".builder-validation-preview input"), "Hi");
  await page
    .locator(".builder-validation-preview p.error")
    .filter({ hasText: /at least 3/i })
    .waitFor({ state: "visible" });
  await fill(page, page.locator(".builder-validation-preview input"), "Plant based");
  await scene(
    page,
    "Dynamic form and custom validation",
    "06 / BUILD THE REGISTRATION FORM",
    "Required identity fields stay in place while a custom question gains live length validation.",
    8,
    "07-form-builder",
  );

  // 6. Configure event-wide capacity and two ticket categories in the form.
  await fill(page, page.locator("#event-capacity"), "60");
  await fill(page, page.locator("#ticket-name-0"), "General admission");
  await fill(page, page.locator("#ticket-capacity-0"), "40");
  await click(page.getByRole("button", { name: /Add ticket category/ }));
  await fill(page, page.locator("#ticket-name-1"), "Community pass");
  await fill(page, page.locator("#ticket-capacity-1"), "20");
  await scene(
    page,
    "Ticket categories and capacity",
    "07 / SET THE ROOM CAPACITY",
    "Event capacity and the two free ticket allocations are set together.",
    5,
    "08-ticket-categories",
  );

  // 7. Save, then explicitly publish with the visible Publish button.
  const createResponse = page.waitForResponse(
    (response) => response.url().endsWith("/api/events") && response.request().method() === "POST",
  );
  await click(page.getByRole("button", { name: "Save event" }));
  assert.equal((await createResponse).status(), 201);
  await page.waitForURL(/\/events\/[a-z0-9]+$/);
  let eventId = new URL(page.url()).pathname.split("/").at(-1);
  assert.ok(eventId, "The visible Save event action must create the event.");
  await page.getByRole("button", { name: "Publish event" }).waitFor({ state: "visible" });
  await scene(
    page,
    "Event draft saved",
    "08 / REVIEW THE DRAFT",
    "The event now exists as an editable draft in the organization workspace.",
    3,
    "09-event-draft",
  );
  await click(page.getByRole("button", { name: "Publish event" }));
  await page.locator(".status-notice").filter({ hasText: "Your event is live" }).waitFor({ state: "visible" });
  await scene(
    page,
    "Event published through the UI",
    "09 / PUBLISH",
    "The organizer publishes the event using the Publish event button.",
    5,
    "10-published",
  );

  // This is a read-only lookup after UI creation/publication, used only to open
  // the public route. No event or registration is created through an API call.
  const eventListResponse = await page.request.get(`${origin}/api/events`);
  assert.equal(eventListResponse.status(), 200);
  const { events } = await eventListResponse.json();
  const eventDetails = events.find((event) => event.name === eventName);
  assert.ok(eventDetails, "The saved event must be present in the signed-in event list.");
  eventId = eventDetails.id;
  const eventSlug = eventDetails.slug;
  assert.ok(eventSlug);
  await mark("Published public slug obtained with a read-only request");

  // Sign out in the app, verify the session cookie is gone, and visit the
  // published public URL as an unauthenticated visitor.
  await click(page.getByRole("button", { name: "Sign out" }));
  await page.waitForURL(origin + "/");
  const cookiesAfterSignOut = await context.cookies();
  assert.equal(
    cookiesAfterSignOut.some((cookie) => cookie.name === "eventra_session"),
    false,
    "Public event visit must happen after signing out.",
  );
  await mark("Organizer signed out before visiting public event");
  await page.goto(`${origin}/event/${eventSlug}`, { waitUntil: "domcontentloaded" });
  await page.locator(".public-hero h1").waitFor({ state: "visible" });
  await scene(
    page,
    "Unauthenticated public event page",
    "10 / PUBLIC EVENT PAGE · SIGNED OUT",
    "The published URL is open in a browser with no organizer session.",
    8,
    "11-public-event",
  );
  await page.evaluate(() => window.scrollTo({ top: window.innerHeight * 0.85, behavior: "smooth" }));
  await hold(3);
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: "smooth" }));

  // 8. Register a fictional attendee through the public form.
  const previousCaptures = new Set(
    (await readdir(captureDirectory)).filter((name) => name.endsWith(".eml")),
  );
  await check(page.getByRole("radio", { name: /Community pass/ }));
  await fill(page, page.getByLabel("Full name *"), attendeeName);
  await fill(page, page.getByLabel("Email address *"), attendeeEmail);
  await fill(page, page.getByLabel("Dietary note *"), "Plant based");
  await scene(
    page,
    "Registration form completed",
    "11 / PARTICIPANT REGISTRATION",
    "Maya selects the Community pass and completes the required registration fields.",
    6,
    "12-registration-form",
  );
  const registrationResponse = page.waitForResponse(
    (response) => response.url().includes(`/api/public/events/${eventSlug}/register`) && response.request().method() === "POST",
  );
  await click(page.getByRole("button", { name: "Complete free registration" }));
  const registrationResult = await registrationResponse;
  assert.equal(registrationResult.status(), 201);
  await page.waitForURL(/\/confirmation\/[A-Za-z0-9_-]{43}$/);
  const confirmationUrl = page.url();
  await page.getByRole("heading", { name: "Your place is confirmed." }).waitFor({ state: "visible" });
  await page.getByText(/accepted by the email provider/i).waitFor({ state: "visible" });
  const verificationToken = await page.locator(".ticket-preview-qr").getAttribute("data-verification-token");
  assert.match(verificationToken ?? "", /^[A-Za-z0-9_-]{43}$/);
  await scene(
    page,
    "Private confirmation page",
    "12 / PRIVATE CONFIRMATION",
    "The registration receives a private confirmation page and a separate ticket QR.",
    8,
    "13-confirmation",
  );

  // 9. Show the actual message captured by the loopback SMTP sandbox, with its
  // private confirmation URL redacted in the displayed offline copy.
  const emailFile = await waitForNewCapture(previousCaptures);
  const emailHtml = extractHtmlEmail(await readFile(emailFile, "utf8"));
  assert.match(emailHtml, /The Night Garden Assembly/);
  assert.match(emailHtml, /Maya/);
  assert.match(emailHtml, /\/confirmation\//);
  const redactedEmail = emailHtml.replace(
    /href=["'][^"']*\/confirmation\/[^"']+["']/gi,
    'href="#private-confirmation-link-redacted"',
  );
  await page.setContent(
    `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>EVENTRA local email capture</title></head><body style="margin:0;background:#e7e6df;padding:88px 24px 24px;font:15px/1.55 Arial,sans-serif;color:#171717"><div style="position:fixed;z-index:10;inset:0 0 auto;background:#13201a;color:#f4f1e7;padding:18px 28px;font:600 14px/1.4 Arial,sans-serif;letter-spacing:.08em">LOCAL SMTP CAPTURE · PRIVATE LINK REDACTED</div><main style="max-width:720px;margin:0 auto;background:#fff;padding:36px;border-radius:14px;box-shadow:0 18px 60px #0002">${redactedEmail}</main></body></html>`,
    { waitUntil: "domcontentloaded" },
  );
  await scene(
    page,
    "SMTP confirmation email capture",
    "13 / EMAIL SANDBOX · MESSAGE CAPTURED",
    "This message came from the local SMTP sandbox; its private link is redacted in the preview.",
    5,
    "14-smtp-capture",
  );

  // 10. Download the PDF through the private download credential and open the
  // resulting file in Chromium's built-in PDF viewer for the recording.
  await page.goto(confirmationUrl, { waitUntil: "domcontentloaded" });
  const download = page.waitForEvent("download");
  await click(page.getByRole("link", { name: "Download ticket" }));
  const ticketDownload = await download;
  const ticketPath = path.join(output, "eventra-final-ticket.pdf");
  await ticketDownload.saveAs(ticketPath);
  assert.ok((await stat(ticketPath)).size > 1000);
  await mark("Downloadable PDF ticket created");
  const ticketPreviewPrefix = path.join(output, "eventra-final-ticket-preview");
  const pdfRender = spawnSync(
    "pdftoppm",
    ["-png", "-f", "1", "-singlefile", ticketPath, ticketPreviewPrefix],
    { encoding: "utf8" },
  );
  assert.equal(
    pdfRender.status,
    0,
    `The downloaded PDF could not be rendered for review: ${pdfRender.stderr}`,
  );
  const ticketPreviewPath = `${ticketPreviewPrefix}.png`;
  const ticketPreview = (await readFile(ticketPreviewPath)).toString("base64");
  await page.setContent(
    `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Downloaded EVENTRA ticket</title></head><body style="margin:0;background:#171b17;color:#f3f1e9;font:14px/1.5 Arial,sans-serif"><header style="padding:20px 34px;border-bottom:1px solid #ffffff22;letter-spacing:.12em;font-size:12px;color:#b8fc68">EVENTRA / DOWNLOADED TICKET · LOCAL PDF RENDER</header><main data-ticket-proof style="height:calc(100vh - 62px);display:grid;place-items:center;padding:26px;box-sizing:border-box"><img alt="Rendered first page of Maya Chen’s downloaded EVENTRA ticket PDF" src="data:image/png;base64,${ticketPreview}" style="max-width:100%;max-height:100%;object-fit:contain;box-shadow:0 18px 56px #0008"/></main></body></html>`,
    { waitUntil: "domcontentloaded" },
  );
  await page.locator("[data-ticket-proof] img").evaluate((image) => image.decode());
  await scene(
    page,
    "Downloaded ticket PDF rendered for visual review",
    "14 / DOWNLOADABLE PDF TICKET",
    "The PDF was generated from Maya’s saved registration and downloaded through its private token.",
    9,
    "15-ticket-pdf",
  );
  removeCompletedDownloadFailure(appRequestFailures, "/api/tickets/download/");

  // 11. Verify the actual public QR token. It must return validity only.
  await page.goto(`${origin}/api/tickets/verify/${verificationToken}`, { waitUntil: "domcontentloaded" });
  await page.getByText(/valid/i).waitFor({ state: "visible" });
  await caption(
    page,
    "15 / QR VERIFICATION",
    "The QR credential reports ticket validity only; attendee details and PDF access stay private.",
  );
  await captureEvidence(page, "16-qr-verification.png");
  await hold(5);
  await mark("Public QR verification returned validity without attendee details");

  // 12. Return to organizer access through the sign-in interface.
  await page.goto(`${origin}/login`, { waitUntil: "domcontentloaded" });
  await fill(page, page.getByLabel("Work email"), signupEmail);
  await fill(page, page.getByLabel("Password"), signupPassword);
  await scene(
    page,
    "Organizer signs back in",
    "16 / ORGANIZER WORKSPACE",
    "The organizer signs back in to review the new attendee and event activity.",
    3,
    "17-organizer-login",
  );
  await click(page.getByRole("button", { name: "Sign in to Eventra" }));
  await page.waitForURL("**/dashboard");
  await page.getByRole("heading", { name: "Good things start here." }).waitFor({ state: "visible" });
  await scene(
    page,
    "Dashboard with live event activity",
    "17 / DASHBOARD",
    "The organization dashboard now reflects the event and registration.",
    4,
    "18-dashboard-after-registration",
  );

  // 13. Search, filter, inspect and export from participant management.
  await page.goto(`${origin}/events/${eventId}/participants`, { waitUntil: "domcontentloaded" });
  await page.getByRole("heading", { name: "People coming along." }).waitFor({ state: "visible" });
  const participantRow = page.locator(".participant-table tbody tr").filter({ hasText: attendeeName });
  await participantRow.waitFor({ state: "visible" });
  await fill(page, page.getByLabel("Search attendees"), attendeeName);
  await participantRow.waitFor({ state: "visible" });
  await select(page, page.getByLabel("Filter by ticket category"), { label: "Community pass" });
  await participantRow.waitFor({ state: "visible" });
  await click(participantRow.locator("summary"));
  await page.getByText("Dietary note:", { exact: false }).waitFor({ state: "visible" });
  await scene(
    page,
    "Participant search and ticket filter",
    "18 / PARTICIPANT MANAGEMENT",
    "Search, ticket filtering and the saved response are shown in the organizer view.",
    6,
    "19-participants",
  );
  const csvDownload = page.waitForEvent("download");
  await click(page.getByRole("link", { name: /Download CSV/ }));
  const csv = await csvDownload;
  await csv.saveAs(path.join(output, "participants.csv"));
  assert.ok((await stat(path.join(output, "participants.csv"))).size > 100);
  await mark("Participant CSV export downloaded");
  removeCompletedDownloadFailure(appRequestFailures, `/api/events/${eventId}/export`);
  await hold(3);

  // 14. Real registration analytics, including the accessible chart data.
  await page.goto(`${origin}/events/${eventId}/analytics`, { waitUntil: "domcontentloaded" });
  await page.getByRole("heading", { name: eventName }).waitFor({ state: "visible" });
  await select(page, page.getByLabel("Date range"), "all");
  await click(page.getByRole("button", { name: "Apply range" }));
  await page.getByRole("heading", { name: "Daily registrations" }).waitFor({ state: "visible" });
  await click(page.locator(".analytics-data-table summary"));
  await scene(
    page,
    "Registration analytics",
    "19 / REGISTRATION ANALYTICS",
    "The trend, ticket mix and seat capacity come from the saved registration records.",
    9,
    "20-analytics",
  );
  await page.goto(`${origin}/dashboard`, { waitUntil: "domcontentloaded" });
  await page.getByRole("heading", { name: "Good things start here." }).waitFor({ state: "visible" });
  await scene(
    page,
    "EVENTRA close",
    "EVENTRA / MAKE ROOM FOR A GOOD IDEA",
    "One event, one attendee and a clear view from creation through attendance.",
    4,
    "21-close",
  );

  const rawVideoPath = await page.video().path();
  const workflowElapsedMilliseconds = Date.now() - captureStartedAt;
  await context.close();
  context = undefined;
  await rm(videoPath, { force: true });
  await rename(rawVideoPath, videoPath);
  const videoBytes = (await stat(videoPath)).size;
  const metadataPage = await browser.newPage();
  await metadataPage.goto(pathToFileURL(videoPath).href, { waitUntil: "load" });
  const videoMetadata = await metadataPage.locator("video").evaluate(
    (video) =>
      new Promise((resolve, reject) => {
        const readMetadata = () =>
          resolve({
            durationSeconds: video.duration,
            width: video.videoWidth,
            height: video.videoHeight,
          });
        if (video.readyState >= 1) return readMetadata();
        video.addEventListener("loadedmetadata", readMetadata, { once: true });
        video.addEventListener(
          "error",
          () => reject(new Error("The recorded WebM could not be decoded.")),
          { once: true },
        );
        setTimeout(() => reject(new Error("WebM metadata inspection timed out.")), 15_000);
      }),
  );
  await metadataPage.close();
  const durationMilliseconds = Math.round(videoMetadata.durationSeconds * 1000);
  const trackTypes = readWebmTrackTypes(await readFile(videoPath));
  assert.ok(trackTypes.includes(1), "The WebM must contain a video track.");
  assert.equal(trackTypes.includes(2), false, "The recording must not claim audio that was not captured.");
  assert.equal(videoMetadata.width, pageWidth);
  assert.equal(videoMetadata.height, pageHeight);
  const timelinePath = path.join(output, "workflow-timestamps.json");
  await writeFile(
    timelinePath,
    JSON.stringify(
      {
        video: path.relative(root, videoPath).replaceAll("\\", "/"),
        isolatedDatabase: path.relative(root, databasePath).replaceAll("\\", "/"),
        durationMilliseconds,
        workflowElapsedMilliseconds,
        resolution: `${videoMetadata.width}x${videoMetadata.height}`,
        audioRecorded: trackTypes.includes(2),
        webmTrackTypes: trackTypes,
        fileBytes: videoBytes,
        steps: timestamps,
        consoleErrors,
        httpErrors,
        pageErrors,
        appRequestFailures,
      },
      null,
      2,
    ),
  );
  console.info(
    JSON.stringify(
      {
        result: "recorded",
        video: path.relative(root, videoPath),
        isolatedDatabase: path.relative(root, databasePath),
        durationSeconds: videoMetadata.durationSeconds,
        resolution: `${videoMetadata.width}x${videoMetadata.height}`,
        fileBytes: videoBytes,
        audioRecorded: trackTypes.includes(2),
        webmTrackTypes: trackTypes,
        emailCapturedByLocalSandbox: true,
        workflowTimestamps: path.relative(root, timelinePath),
        consoleErrors,
        httpErrors,
        pageErrorCount: pageErrors.length,
        appRequestFailures,
      },
      null,
      2,
    ),
  );
  assert.ok(durationMilliseconds >= 180_000, "Demo must run for at least three minutes.");
  assert.ok(durationMilliseconds <= 300_000, "Demo must run for no more than five minutes.");
  assert.equal(pageErrors.length, 0, "The browser emitted page errors during recording.");
  assert.deepEqual(consoleErrors, [], "The browser emitted console errors during recording.");
  assert.deepEqual(httpErrors, [], "An HTTP response failed during recording.");
  assert.deepEqual(appRequestFailures, [], "An EVENTRA request failed during recording.");
} finally {
  await context?.close();
  await browser?.close();
  await stopChild(server, serverExit);
  await stopChild(emailServer, emailExit);
}

async function assertPortAvailable(portNumber, label) {
  const probe = spawnSync(
    process.execPath,
    [
      "-e",
      `const n=require('node:net');const s=n.createServer();s.once('error',e=>process.exit(e.code==='EADDRINUSE'?2:1));s.listen(${portNumber},'127.0.0.1',()=>s.close(()=>process.exit(0)))`,
    ],
    { encoding: "utf8" },
  );
  if (probe.status === 2) throw new Error(`${label} port ${portNumber} is already in use.`);
  if (probe.status !== 0) throw new Error(`Could not check ${label} port.`);
}

async function waitForPort(portNumber, child, getLog) {
  for (let attempt = 0; attempt < 80; attempt += 1) {
    if (child.exitCode !== null) break;
    const open = await new Promise((resolve) => {
      const probe = createServer();
      probe.once("error", (error) => resolve(error.code === "EADDRINUSE"));
      probe.listen(portNumber, "127.0.0.1", () => probe.close(() => resolve(false)));
    });
    if (open) return;
    await hold(0.25);
  }
  throw new Error(`Local email sandbox failed to start. ${getLog()}`);
}

async function waitForApp() {
  for (let attempt = 0; attempt < 120; attempt += 1) {
    if (server.exitCode !== null) break;
    try {
      const response = await fetch(origin, { signal: AbortSignal.timeout(1000) });
      if (response.ok) return;
    } catch {
      // Readiness polling does not add delay once the dev server is available.
    }
    await hold(0.5);
  }
  throw new Error(`Local EVENTRA server did not become ready. ${serverLog}`);
}

function captureChildOutput(child, append) {
  for (const stream of [child.stdout, child.stderr]) {
    stream?.on("data", (chunk) => append(chunk.toString()));
  }
}

async function stopChild(child, exitPromise) {
  if (!child || child.exitCode !== null) return;
  if (process.platform === "win32" && child.pid) {
    spawnSync("taskkill", ["/PID", String(child.pid), "/T", "/F"], { stdio: "ignore" });
  } else {
    child.kill("SIGTERM");
  }
  await Promise.race([exitPromise, hold(3)]);
}

function hold(seconds) {
  return new Promise((resolve) => setTimeout(resolve, seconds * 1000));
}

async function createDemoAssets(bannerPath, logoPath) {
  const banner = `<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="900" viewBox="0 0 1600 900">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#111813"/><stop offset=".52" stop-color="#26382b"/><stop offset="1" stop-color="#101411"/></linearGradient>
    <radialGradient id="glow"><stop stop-color="#d6f0a0" stop-opacity=".9"/><stop offset="1" stop-color="#9cd66a" stop-opacity="0"/></radialGradient>
    <linearGradient id="arch" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#d3f48f" stop-opacity=".82"/><stop offset="1" stop-color="#8fb767" stop-opacity=".1"/></linearGradient>
  </defs>
  <rect width="1600" height="900" fill="url(#bg)"/>
  <circle cx="1180" cy="350" r="540" fill="url(#glow)" opacity=".55"/>
  <path d="M850 900V425C850 240 1000 90 1185 90s335 150 335 335v475" fill="none" stroke="url(#arch)" stroke-width="8"/>
  <path d="M970 900V470c0-118 96-214 215-214s215 96 215 214v430" fill="#101613" fill-opacity=".42" stroke="#d6f0a0" stroke-opacity=".42" stroke-width="2"/>
  <path d="M0 690c195-95 319-84 470-14s266 82 430 31 360-79 700 6v187H0z" fill="#18251b" opacity=".84"/>
  <g fill="#e5f6bf" opacity=".85"><circle cx="1170" cy="130" r="3"/><circle cx="1380" cy="180" r="2"/><circle cx="1040" cy="214" r="2"/><circle cx="1480" cy="370" r="3"/><circle cx="930" cy="332" r="2"/><circle cx="1265" cy="520" r="2"/><circle cx="1070" cy="450" r="3"/></g>
</svg>`;
  const logo = `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">
  <defs><linearGradient id="mark" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#e2f8a6"/><stop offset="1" stop-color="#a9d574"/></linearGradient></defs>
  <rect width="512" height="512" rx="96" fill="#111813"/>
  <circle cx="256" cy="256" r="178" fill="none" stroke="#d4ef96" stroke-opacity=".26" stroke-width="3"/>
  <path d="M148 350V221c0-60 48-108 108-108s108 48 108 108v129h-42V221c0-37-29-66-66-66s-66 29-66 66v129z" fill="url(#mark)"/>
  <circle cx="256" cy="349" r="28" fill="#d4ef96"/>
  <path d="M388 122l8 23 23 8-23 8-8 23-8-23-23-8 23-8z" fill="#d4ef96"/>
</svg>`;
  await sharp(Buffer.from(banner)).png().toFile(bannerPath);
  await sharp(Buffer.from(logo)).png().toFile(logoPath);
}

function installVisibleCursor() {
  const install = () => {
    if (!document.body || document.querySelector("[data-eventra-demo-cursor]")) return;
    const cursor = document.createElement("span");
    cursor.dataset.eventraDemoCursor = "";
    cursor.setAttribute("aria-hidden", "true");
    cursor.style.cssText = "position:fixed;z-index:2147483646;left:-40px;top:-40px;width:18px;height:18px;border:2px solid #fff;border-radius:50%;background:rgba(184,252,104,.7);box-shadow:0 0 0 5px rgba(184,252,104,.24),0 2px 9px rgba(0,0,0,.4);pointer-events:none;transform:translate(-50%,-50%);transition:left 70ms linear,top 70ms linear,transform 100ms ease";
    document.body.append(cursor);
    document.addEventListener("pointermove", (event) => {
      cursor.style.left = `${event.clientX}px`;
      cursor.style.top = `${event.clientY}px`;
    }, true);
    document.addEventListener("pointerdown", () => {
      cursor.style.transform = "translate(-50%,-50%) scale(.76)";
    }, true);
    document.addEventListener("pointerup", () => {
      cursor.style.transform = "translate(-50%,-50%) scale(1)";
    }, true);
    const style = document.createElement("style");
    style.textContent = "*,*::before,*::after{cursor:none!important}";
    document.head.append(style);
  };
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", install, { once: true });
  } else {
    install();
  }
}

async function scene(page, name, title, copy, seconds, evidenceName) {
  await caption(page, title, copy);
  await mark(name);
  await captureEvidence(page, `${evidenceName}.png`);
  await hold(seconds);
}

async function caption(page, title, copy) {
  await page.evaluate(({ title, copy }) => {
    let node = document.querySelector("[data-eventra-demo-caption]");
    if (!node) {
      node = document.createElement("aside");
      node.dataset.eventraDemoCaption = "";
      node.style.cssText = "position:fixed;z-index:2147483647;left:42px;bottom:34px;max-width:760px;padding:18px 24px;background:rgba(14,22,17,.94);color:#f3f1e9;border-left:3px solid #b8fc68;font:500 18px/1.45 Arial,sans-serif;box-shadow:0 10px 38px rgba(0,0,0,.24);pointer-events:none;backdrop-filter:blur(14px);transition:opacity .25s ease";
      const heading = document.createElement("strong");
      heading.dataset.captionTitle = "";
      heading.style.cssText = "display:block;margin-bottom:5px;color:#b8fc68;letter-spacing:.14em;font-size:12px;text-transform:uppercase";
      const body = document.createElement("span");
      body.dataset.captionCopy = "";
      node.append(heading, body);
      document.body.append(node);
    }
    node.querySelector("[data-caption-title]").textContent = title;
    node.querySelector("[data-caption-copy]").textContent = copy;
  }, { title, copy });
}

async function captureEvidence(page, filename) {
  await page.screenshot({
    path: path.join(evidenceDir, filename),
    animations: "disabled",
    timeout: 20_000,
  }).catch(() => undefined);
}

async function mark(name) {
  timestamps.push({
    step: name,
    time: formatTime(Date.now() - captureStartedAt),
  });
}

function removeCompletedDownloadFailure(failures, endpoint) {
  for (let index = failures.length - 1; index >= 0; index -= 1) {
    if (failures[index].startsWith(endpoint)) failures.splice(index, 1);
  }
}

function readWebmTrackTypes(buffer) {
  function readVint(offset, keepMarker) {
    const first = buffer[offset];
    if (first === undefined) throw new Error("Invalid WebM element boundary.");
    let marker = 0x80;
    let length = 1;
    while (!(first & marker)) {
      marker >>= 1;
      length += 1;
      if (length > 8) throw new Error("Invalid WebM variable integer.");
    }
    let value = BigInt(keepMarker ? first : first & (marker - 1));
    for (let index = 1; index < length; index += 1)
      value = (value << 8n) | BigInt(buffer[offset + index]);
    return { length, value };
  }

  function* elements(start, limit) {
    let position = start;
    while (position < limit) {
      const id = readVint(position, true);
      position += id.length;
      const size = readVint(position, false);
      position += size.length;
      const unknownSize =
        size.value === (1n << BigInt(size.length * 7)) - 1n;
      const dataEnd = unknownSize ? limit : position + Number(size.value);
      if (dataEnd > limit || dataEnd < position)
        throw new Error("Invalid WebM element length.");
      yield { id: Number(id.value), dataStart: position, dataEnd };
      if (unknownSize) break;
      position = dataEnd;
    }
  }

  const segment = [...elements(0, buffer.length)].find(
    (element) => element.id === 0x18538067,
  );
  if (!segment) throw new Error("The WebM segment is missing.");
  const tracks = [...elements(segment.dataStart, segment.dataEnd)].find(
    (element) => element.id === 0x1654ae6b,
  );
  if (!tracks) throw new Error("The WebM track metadata is missing.");
  const trackTypes = [];
  for (const entry of elements(tracks.dataStart, tracks.dataEnd)) {
    if (entry.id !== 0xae) continue;
    const trackType = [...elements(entry.dataStart, entry.dataEnd)].find(
      (element) => element.id === 0x83,
    );
    if (!trackType) continue;
    let type = 0;
    for (let index = trackType.dataStart; index < trackType.dataEnd; index += 1)
      type = type * 256 + buffer[index];
    trackTypes.push(type);
  }
  return trackTypes;
}

function formatTime(milliseconds) {
  const total = Math.max(0, Math.floor(milliseconds / 1000));
  return `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
}

async function pointAt(page, locator) {
  await locator.scrollIntoViewIfNeeded();
  const box = await locator.boundingBox();
  if (!box) throw new Error("Could not locate a visible demonstration control.");
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 7 });
  await hold(0.1);
}

async function fill(page, locator, value) {
  await pointAt(page, locator);
  await locator.fill(value);
}

async function click(locator) {
  const page = locator.page();
  await pointAt(page, locator);
  await locator.click();
}

async function check(locator) {
  const page = locator.page();
  await pointAt(page, locator);
  await locator.check();
}

async function select(page, locator, value) {
  await pointAt(page, locator);
  await locator.selectOption(value);
}

async function waitForInputValue(page, selector, substring) {
  await page.waitForFunction(
    ({ selector, substring }) =>
      document.querySelector(selector)?.value?.includes(substring) ?? false,
    { selector, substring },
    { timeout: 30_000 },
  );
}

async function waitForNewCapture(previousCaptures) {
  for (let attempt = 0; attempt < 100; attempt += 1) {
    const files = (await readdir(captureDirectory)).filter(
      (name) => name.endsWith(".eml") && !previousCaptures.has(name),
    );
    if (files.length) {
      const details = await Promise.all(
        files.map(async (name) => ({
          name,
          modified: (await stat(path.join(captureDirectory, name))).mtimeMs,
        })),
      );
      details.sort((left, right) => right.modified - left.modified);
      return path.join(captureDirectory, details[0].name);
    }
    await hold(0.2);
  }
  throw new Error("The local SMTP sandbox did not capture the confirmation email.");
}

function extractHtmlEmail(rawEmail) {
  const firstSeparator = rawEmail.search(/\r?\n\r?\n/);
  if (firstSeparator < 0) throw new Error("Captured email has no MIME body.");
  const rootHeaders = rawEmail.slice(0, firstSeparator);
  const rootBody = rawEmail.slice(firstSeparator).replace(/^\r?\n\r?\n/, "");
  const boundary = rootHeaders.match(/boundary=["']?([^"';\s]+)["']?/i)?.[1];
  const parts = boundary
    ? rootBody.split(`--${boundary}`).filter((part) => part.trim() && !part.trim().startsWith("--"))
    : [rawEmail];
  const htmlPart = parts.find((part) => /content-type:\s*text\/html/i.test(part));
  if (!htmlPart) throw new Error("Captured confirmation email has no HTML body.");
  const separator = htmlPart.search(/\r?\n\r?\n/);
  if (separator < 0) throw new Error("Captured HTML email part is malformed.");
  const headers = htmlPart.slice(0, separator);
  let body = htmlPart.slice(separator).replace(/^\r?\n\r?\n/, "").trim();
  if (/content-transfer-encoding:\s*base64/i.test(headers)) {
    body = Buffer.from(body.replace(/\s/g, ""), "base64").toString("utf8");
  } else if (/content-transfer-encoding:\s*quoted-printable/i.test(headers)) {
    const binary = body.replace(/=\r?\n/g, "").replace(/=([0-9a-f]{2})/gi, (_match, hex) => String.fromCharCode(parseInt(hex, 16)));
    body = Buffer.from(binary, "binary").toString("utf8");
  }
  return body.replace(/\r?\n--[^\r\n]+--?\s*$/, "");
}

function scrub(value) {
  return value
    .replace(/\b[A-Za-z0-9_-]{43}\b/g, "[private token]")
    .replace(/[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}/g, "[email]")
    .slice(0, 500);
}
