import { expect, test, type Browser, type BrowserContext, type Page } from "@playwright/test";
import { mkdir, stat, unlink } from "node:fs/promises";
import { basename, resolve, sep } from "node:path";
import type { BrowserContextOptions } from "playwright-core";

const recordingDirectory = process.env.EVENTRA_CAPTURE_LEGACY_EVIDENCE === "1"
  ? "docs/creative-frontend/recordings"
  : "test-results/creative-recordings";
const viewport = { width: 1440, height: 900 };
const appBaseUrl = "http://127.0.0.1:3100";

async function prepareContext(browser: Browser, options: BrowserContextOptions = {}) {
  const context = await browser.newContext({
    baseURL: appBaseUrl,
    viewport,
    recordVideo: { dir: recordingDirectory, size: viewport },
    ...options,
  });
  await context.addInitScript(() => {
    try { sessionStorage.setItem("eventra:opening-seen", "1"); } catch { /* private browsing */ }
  });
  return context;
}

async function saveRecording(context: BrowserContext, page: Page, name: string) {
  await page.waitForTimeout(450);
  const video = page.video();
  await context.close();
  expect(video, `${name} should have an active recording`).toBeTruthy();
  const destination = `${recordingDirectory}/${name}.webm`;
  const rawPath = await video!.path();
  await video!.saveAs(destination);
  const recordingRoot = resolve(recordingDirectory);
  const absoluteRawPath = resolve(rawPath);
  if (absoluteRawPath.startsWith(`${recordingRoot}${sep}`) && basename(rawPath).startsWith("page@")) {
    await unlink(absoluteRawPath);
  }
  expect((await stat(destination)).size, `${name} recording should contain frames`).toBeGreaterThan(1024);
}

async function beginPage(context: BrowserContext) {
  const page = await context.newPage();
  page.setDefaultTimeout(10_000);
  return page;
}

async function createDemoEvent(page: Page, suffix: string, organizerEmail: string) {
  const startsAt = new Date(Date.now() + 14 * 86_400_000);
  const created = await page.request.post("/api/events", {
    data: {
      name: `Motion recording gathering ${suffix}`,
      description: "A local synthetic event used for the creative recording suite.",
      category: "Community",
      venue: "North Hall",
      mode: "In person",
      organizerName: `Motion Recording Studio ${suffix}`,
      organizerEmail,
      organizerPhone: "+1 415 555 0166",
      startsAt: startsAt.toISOString(),
      endsAt: new Date(startsAt.getTime() + 3 * 60 * 60 * 1000).toISOString(),
      capacity: 50,
      themeColor: "#b8fc68",
      pageConfig: {
        template: "editorial",
        headline: "A gathering worth remembering.",
        highlights: ["Good people, good ideas."],
        sections: ["About the event"],
        content: { "About the event": "An evening together." },
      },
      formConfig: [
        { id: "full-name", label: "Full name", type: "text", required: true, options: [], identityRole: "name" },
        { id: "email", label: "Email address", type: "email", required: true, options: [], identityRole: "email" },
      ],
      tickets: [{ name: "General admission", capacity: 50 }],
    },
  });
  expect(created.status()).toBe(201);
  const { event } = await created.json();
  const published = await page.request.post(`/api/events/${event.id}/publish`, { data: { published: true } });
  expect(published.status()).toBe(200);
  const owned = await page.request.get(`/api/events/${event.id}`);
  expect(owned.status()).toBe(200);
  const { event: persistedEvent } = await owned.json();
  const registration = await page.request.post(`/api/public/events/${persistedEvent.slug}/register`, {
    data: {
      ticketId: persistedEvent.tickets[0].id,
      answers: { "full-name": "Synthetic Recording Guest", email: `guest-${suffix}@example.test` },
    },
  });
  expect(registration.status()).toBe(201);
  const { registration: seedRegistration } = await registration.json();
  return { event: persistedEvent, confirmationToken: seedRegistration.confirmationToken as string };
}

test("captures twelve separate creative flow recordings", async ({ browser }) => {
  test.setTimeout(300_000);
  await mkdir(recordingDirectory, { recursive: true });

  const loaderContext = await browser.newContext({
    baseURL: appBaseUrl,
    viewport,
    recordVideo: { dir: recordingDirectory, size: viewport },
  });
  await loaderContext.addInitScript(() => {
    try { sessionStorage.removeItem("eventra:opening-seen"); } catch { /* private browsing */ }
  });
  const loaderPage = await beginPage(loaderContext);
  await loaderPage.goto("/", { waitUntil: "domcontentloaded" });
  await expect(loaderPage.locator(".brand-opening")).toBeVisible({ timeout: 10_000 });
  await loaderPage.waitForTimeout(1_500);
  await loaderPage.keyboard.press("Escape");
  await expect(loaderPage.locator(".brand-opening")).toHaveCount(0, { timeout: 10_000 });
  await saveRecording(loaderContext, loaderPage, "01-cinematic-loader");

  const heroContext = await prepareContext(browser);
  const heroPage = await beginPage(heroContext);
  await heroPage.goto("/", { waitUntil: "domcontentloaded" });
  await expect(heroPage.locator(".marketing")).toBeVisible();
  await expect(heroPage.getByRole("heading", { name: /make it a moment/i })).toBeVisible();
  await heroPage.mouse.move(1290, 670);
  await heroPage.mouse.wheel(0, 240);
  await saveRecording(heroContext, heroPage, "02-hero-experience");

  const spatialContext = await prepareContext(browser);
  const spatialPage = await beginPage(spatialContext);
  await spatialPage.goto("/motion-lab", { waitUntil: "domcontentloaded" });
  await expect(spatialPage.getByRole("heading", { name: "Motion, with a point of view." })).toBeVisible();
  const liquidCanvas = spatialPage.locator(".motion-lab-liquid-canvas");
  await liquidCanvas.scrollIntoViewIfNeeded();
  await liquidCanvas.hover();
  await expect.poll(() => liquidCanvas.evaluate((element) => {
    const canvas = element as HTMLCanvasElement;
    return ["ready", "fallback", "unavailable"].includes(canvas.dataset.webglState ?? "")
      || !!canvas.getContext("webgl2");
  })).toBe(true);
  const passCanvas = spatialPage.locator(".motion-lab-pass-canvas");
  await passCanvas.scrollIntoViewIfNeeded();
  await passCanvas.hover({ position: { x: 500, y: 140 } });
  await saveRecording(spatialContext, spatialPage, "03-3d-interaction");

  const storyContext = await prepareContext(browser);
  const storyPage = await beginPage(storyContext);
  await storyPage.goto("/", { waitUntil: "domcontentloaded" });
  const story = storyPage.locator("[data-horizontal-story]");
  await story.scrollIntoViewIfNeeded();
  await expect(story).toHaveClass(/is-horizontal/);
  await storyPage.locator("[data-collection-next]").click();
  await expect(storyPage.locator("[data-collection-index]")).toHaveText("02 / 03");
  await storyPage.mouse.wheel(0, 520);
  await saveRecording(storyContext, storyPage, "04-scroll-storytelling");

  const typographyContext = await prepareContext(browser);
  const typographyPage = await beginPage(typographyContext);
  await typographyPage.goto("/motion-lab", { waitUntil: "domcontentloaded" });
  await typographyPage.getByRole("button", { name: "Replay type" }).click();
  const typographyPattern = typographyPage.locator('[data-pattern-id="007"]');
  await typographyPattern.scrollIntoViewIfNeeded();
  await typographyPattern.locator("[data-pattern-replay]").click();
  await expect(typographyPattern.locator("[data-pattern-replay]")).toHaveAttribute("aria-pressed", "true");
  await saveRecording(typographyContext, typographyPage, "05-kinetic-typography");

  const transitionContext = await prepareContext(browser);
  const transitionPage = await beginPage(transitionContext);
  await transitionPage.goto("/login", { waitUntil: "domcontentloaded" });
  await expect(transitionPage.getByRole("heading", { name: "Welcome back." })).toBeVisible();
  await transitionPage.getByRole("link", { name: "Create an account" }).click();
  await expect(transitionPage).toHaveURL(/\/signup$/);
  await expect(transitionPage.getByRole("heading", { name: "Make an entrance." })).toBeVisible();
  await saveRecording(transitionContext, transitionPage, "06-page-transitions");

  const interactionsContext = await prepareContext(browser);
  const interactionsPage = await beginPage(interactionsContext);
  await interactionsPage.goto("/motion-lab", { waitUntil: "domcontentloaded" });
  const springAction = interactionsPage.locator(".motion-lab-action");
  await springAction.scrollIntoViewIfNeeded();
  await springAction.hover();
  await interactionsPage.keyboard.press("Tab");
  const actionPattern = interactionsPage.locator('[data-pattern-id="011"]');
  await actionPattern.scrollIntoViewIfNeeded();
  await actionPattern.locator("[data-pattern-replay]").click();
  await saveRecording(interactionsContext, interactionsPage, "07-micro-interactions");

  const authContext = await browser.newContext({
    baseURL: appBaseUrl,
    viewport,
    recordVideo: { dir: recordingDirectory, size: viewport },
  });
  const authPage = await beginPage(authContext);
  const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const organizerEmail = `motion-recording-${suffix}@example.test`;
  await authPage.goto("/signup", { waitUntil: "domcontentloaded" });
  await expect(authPage.getByRole("heading", { name: "Make an entrance." })).toBeVisible();
  await authPage.getByLabel("Organization name").fill(`Motion Recording Studio ${suffix}`);
  await authPage.getByLabel("Work email").fill(organizerEmail);
  await authPage.getByLabel("Phone").fill("+1 415 555 0166");
  await authPage.getByLabel("Password", { exact: true }).fill("eventra-recording-test-2026");
  await authPage.getByRole("button", { name: "Create workspace" }).click();
  await expect(authPage).toHaveURL(/\/organization\/settings\?welcome=1/, { timeout: 30_000 });
  const storageState = await authContext.storageState();
  const { event, confirmationToken } = await createDemoEvent(authPage, suffix, organizerEmail);
  await saveRecording(authContext, authPage, "08-authentication");

  const dashboardContext = await prepareContext(browser, { storageState });
  const dashboardPage = await beginPage(dashboardContext);
  await dashboardPage.goto("/dashboard", { waitUntil: "domcontentloaded" });
  await expect(dashboardPage.getByRole("heading", { name: "Make it a moment." })).toBeVisible();
  await dashboardPage.locator(".dash-kpi").first().hover();
  await saveRecording(dashboardContext, dashboardPage, "09-organizer-dashboard");

  const builderContext = await prepareContext(browser, { storageState });
  const builderPage = await beginPage(builderContext);
  await builderPage.goto("/events/new", { waitUntil: "domcontentloaded" });
  await expect(builderPage.getByRole("heading", { name: "Start with the details." })).toBeVisible();
  await builderPage.getByRole("tab", { name: "Page design" }).click();
  await builderPage.locator(".builder-add-menu summary").click();
  await builderPage.getByRole("button", { name: "Image gallery section" }).click();
  await expect(builderPage.locator(".builder-section-row").filter({ hasText: "Event gallery" })).toBeVisible();
  await saveRecording(builderContext, builderPage, "10-event-builder");

  const publicContext = await prepareContext(browser);
  const publicPage = await beginPage(publicContext);
  await publicPage.goto(`/event/${event.slug}`, { waitUntil: "domcontentloaded" });
  await expect(publicPage.getByRole("heading", { name: event.name })).toBeVisible();
  await publicPage.locator(".public-form input").nth(0).fill("Taylor Guest");
  await publicPage.locator('.public-form input[type="email"]').fill(`public-${suffix}@example.test`);
  await publicPage.getByRole("button", { name: "Complete free registration" }).click();
  await expect(publicPage).toHaveURL(/\/confirmation\/[A-Za-z0-9_-]{43}$/, { timeout: 15_000 });
  await expect(publicPage.getByRole("heading", { name: "Your place is confirmed." })).toBeVisible();
  await saveRecording(publicContext, publicPage, "11-public-event-registration");

  const confirmationContext = await prepareContext(browser);
  const confirmationPage = await beginPage(confirmationContext);
  await confirmationPage.goto(`/confirmation/${confirmationToken}`, { waitUntil: "domcontentloaded" });
  await expect(confirmationPage.getByRole("heading", { name: "Your place is confirmed." })).toBeVisible();
  await expect(confirmationPage.getByRole("heading", { name: "Your ticket is ready." })).toBeVisible();
  await confirmationPage.locator(".confirmation-ticket-preview").hover();
  await saveRecording(confirmationContext, confirmationPage, "12-registration-confirmation");

  const names = [
    "01-cinematic-loader.webm", "02-hero-experience.webm", "03-3d-interaction.webm",
    "04-scroll-storytelling.webm", "05-kinetic-typography.webm", "06-page-transitions.webm",
    "07-micro-interactions.webm", "08-authentication.webm", "09-organizer-dashboard.webm",
    "10-event-builder.webm", "11-public-event-registration.webm", "12-registration-confirmation.webm",
  ];
  for (const name of names) expect((await stat(`${recordingDirectory}/${name}`)).size).toBeGreaterThan(1024);
});
