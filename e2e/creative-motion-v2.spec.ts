import { expect, test } from "@playwright/test";
import { mkdir } from "node:fs/promises";

test("records the opening, scroll story, motion lab, auth, organizer, and attendee motion", async ({ browser }) => {
  test.setTimeout(120_000);
  const evidenceDirectory = process.env.EVENTRA_CAPTURE_LEGACY_EVIDENCE === "1"
    ? "docs/creative-frontend" : "test-results/creative-motion-v2";
  const recordingDirectory = `${evidenceDirectory}/recordings`;
  await mkdir(recordingDirectory, { recursive: true });
  const context = await browser.newContext({
    baseURL: "http://127.0.0.1:3100",
    viewport: { width: 1440, height: 900 },
    recordVideo: { dir: recordingDirectory, size: { width: 1440, height: 900 } },
  });
  const page = await context.newPage();
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.addInitScript(() => sessionStorage.removeItem("eventra:opening-seen"));
  await page.goto("/", { waitUntil: "domcontentloaded" });

  const opening = page.locator(".brand-opening");
  await expect(opening).toBeVisible({ timeout: 10_000 });
  // Escape is the loader's accessible skip shortcut and avoids racing a
  // readiness-triggered close while Playwright waits for a pointer click.
  await page.keyboard.press("Escape");
  await expect(opening).toHaveCount(0);
  await page.waitForFunction(() => document.querySelector<HTMLElement>(".marketing")?.dataset.heroIntro === "complete");

  const story = page.locator("[data-horizontal-story]");
  await story.scrollIntoViewIfNeeded();
  await expect(story).toHaveClass(/is-horizontal/);
  await page.locator("[data-collection-next]").click();
  await expect(page.locator("[data-collection-index]")).toHaveText("02 / 03");
  await page.locator(".marketing footer").scrollIntoViewIfNeeded();
  const motionStudiesLink = page.getByRole("link", { name: "Explore Eventra motion studies" });
  await expect(motionStudiesLink).toHaveAttribute("href", "/motion-lab");
  await motionStudiesLink.click();
  await expect(page).toHaveURL(/\/motion-lab$/, { timeout: 20_000 });
  await expect(page.getByRole("heading", { name: /Motion, with a point of view/i })).toBeVisible({ timeout: 20_000 });

  await page.getByRole("button", { name: "Replay vector" }).click();
  await page.getByRole("button", { name: "Replay type" }).click();
  await page.getByRole("button", { name: /Replay liquid/i }).click();
  const ticket = page.locator(".motion-lab-ticket");
  await ticket.scrollIntoViewIfNeeded();
  await ticket.hover();
  const sculpture = page.locator(".motion-lab-liquid-canvas");
  await sculpture.scrollIntoViewIfNeeded();
  await expect.poll(() => sculpture.evaluate((element) => {
    const canvas = element as HTMLCanvasElement;
    return canvas.dataset.webglState === "fallback" ||
      canvas.dataset.webglState === "unavailable" ||
      !!canvas.getContext("webgl2");
  })).toBe(true);
  const holographicPass = page.locator(".motion-lab-pass-canvas");
  await holographicPass.scrollIntoViewIfNeeded();
  await holographicPass.hover({ position: { x: 560, y: 145 } });
  await expect.poll(() => holographicPass.evaluate((element) => {
    const canvas = element as HTMLCanvasElement;
    return canvas.dataset.webglState === "ready" ||
      canvas.dataset.webglState === "fallback" ||
      canvas.dataset.webglState === "unavailable";
  })).toBe(true);
  await page.screenshot({ path: `${evidenceDirectory}/motion-lab-desktop.png`, fullPage: true, animations: "disabled" });

  // Visit auth routes directly so the homepage's first-visit intro cannot
  // hide its navigation links during a video recording.
  await page.goto("/login");
  await expect(page.getByRole("heading", { name: "Welcome back." })).toBeVisible();
  await page.getByRole("link", { name: "Create an account" }).click();
  await expect(page.getByRole("heading", { name: "Make an entrance." })).toBeVisible();
  const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const organizerEmail = `motion-${suffix}@example.test`;
  await page.getByLabel("Organization name").fill(`Motion Studio ${suffix}`);
  await page.getByLabel("Work email").fill(organizerEmail);
  await page.getByLabel("Phone").fill("+1 415 555 0166");
  await page.getByLabel("Password", { exact: true }).fill("eventra-motion-test-2026");
  await page.getByRole("button", { name: "Create workspace" }).click();
  await expect(page).toHaveURL(/\/organization\/settings\?welcome=1/, { timeout: 30_000 });

  await page.goto("/dashboard");
  await expect(page.getByRole("heading", { name: "Make it a moment." })).toBeVisible();
  await page.goto("/events/new");
  await expect(page.getByRole("heading", { name: "Start with the details." })).toBeVisible();
  await page.getByPlaceholder("e.g. Night in bloom").fill("A gathering worth remembering");
  await page.getByRole("tab", { name: "Page design" }).click();
  await page.locator(".builder-add-menu summary").click();
  await page.getByRole("button", { name: "Image gallery section" }).click();
  await expect(page.locator(".builder-section-row").filter({ hasText: "Event gallery" })).toBeVisible();

  const eventPayload = {
    name: `Motion gathering ${suffix}`,
    description: "A temporary event used to record the real attendee flow.",
    category: "Community",
    venue: "North Hall",
    mode: "In person",
    organizerName: `Motion Studio ${suffix}`,
    organizerEmail,
    organizerPhone: "+1 415 555 0166",
    startsAt: new Date(Date.now() + 14 * 86400000).toISOString(),
    endsAt: new Date(Date.now() + 14 * 86400000 + 10800000).toISOString(),
    capacity: 2,
    themeColor: "#b8fc68",
    pageConfig: {
      headline: "A gathering worth remembering.",
      highlights: ["Good people, good ideas."],
      sections: ["About the event"],
      content: { "About the event": "An evening together." },
    },
    formConfig: [
      { id: "full-name", label: "Full name", type: "text", required: true, options: [], identityRole: "name" },
      { id: "email", label: "Email address", type: "email", required: true, options: [], identityRole: "email" },
    ],
    tickets: [{ name: "General admission", capacity: 2 }],
  };
  const created = await page.request.post("/api/events", { data: eventPayload });
  expect(created.status()).toBe(201);
  const { event } = await created.json();
  const published = await page.request.post(`/api/events/${event.id}/publish`, { data: { published: true } });
  expect(published.status()).toBe(200);

  await page.goto(`/events/${event.id}`);
  await expect(page.getByRole("heading", { name: event.name })).toBeVisible();
  await page.goto(`/events/${event.id}/analytics`);
  await expect(page.getByRole("heading", { name: event.name })).toBeVisible();
  await page.goto(`/events/${event.id}/participants`);
  await expect(page.getByRole("heading", { name: "People coming along." })).toBeVisible();

  await page.goto(`/event/${event.slug}`);
  await expect(page.getByRole("heading", { name: event.name })).toBeVisible();
  await page.locator(".public-form input").nth(0).fill("Avery North");
  await page.locator('.public-form input[type="email"]').fill(`attendee-${suffix}@example.test`);
  await page.getByRole("button", { name: "Complete free registration" }).click();
  await expect(page).toHaveURL(/\/confirmation\/[A-Za-z0-9_-]{43}$/, { timeout: 10_000 });
  await expect(page.getByRole("heading", { name: "Your place is confirmed." })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Your ticket is ready." })).toBeVisible();
  await expect(page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).resolves.toBeLessThanOrEqual(1);
  expect(errors).toEqual([]);

  const video = page.video();
  await context.close();
  expect(video).toBeTruthy();
  await video!.saveAs(recordingDirectory + "/creative-motion-v2.webm");
});
