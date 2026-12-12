import { expect, test, type Page } from "@playwright/test";
import { mkdir, writeFile } from "node:fs/promises";

const output = "outputs/eventra-production-audit/screenshots";
const auditViewports = [
  { width: 320, height: 568 },
  { width: 375, height: 667 },
  { width: 390, height: 844 },
  { width: 430, height: 932 },
  { width: 768, height: 1024 },
  { width: 1024, height: 768 },
  { width: 1280, height: 720 },
  { width: 1366, height: 768 },
  { width: 1440, height: 900 },
  { width: 1920, height: 1080 },
  { width: 2560, height: 1440 },
] as const;

async function captureRoute(page: Page, path: string, label: string, viewport: { width: number; height: number }, screenshot: boolean) {
  await page.setViewportSize(viewport);
  await page.goto(path, { waitUntil: "domcontentloaded" });
  await page.locator("body").waitFor({ state: "visible" });
  if (label === "marketing") {
    await expect(page.locator(".hero h1")).toBeVisible();
    if (viewport.width === 1440) {
      const steps = page.locator("[data-story-step]");
      for (let index = 0; index < await steps.count(); index += 1) {
        await steps.nth(index).scrollIntoViewIfNeeded();
        await expect.poll(() => steps.evaluateAll((items) => items.findIndex((item) => item.classList.contains("is-active")))).toBe(index);
        await expect(page.locator("[data-story-frame].is-active")).toHaveCount(1);
      }
      const eventStory = page.locator("[data-horizontal-story]");
      await eventStory.scrollIntoViewIfNeeded();
      await expect(eventStory).toHaveClass(/is-horizontal/);
      await expect(page.locator("[data-collection-prev]")).toBeDisabled();
      await page.locator("[data-collection-next]").click();
      await expect(page.locator("[data-collection-index]")).toHaveText("02 / 03");
      await expect(page.locator("[data-collection-progress]")).not.toHaveAttribute("aria-valuenow", "0");
      await expect.poll(() => page.evaluate(() => {
        const track = document.querySelector<HTMLElement>("[data-horizontal-track]");
        const nextCard = track?.querySelectorAll<HTMLElement>(".event-edition")[1];
        if (!track || !nextCard) return Number.POSITIVE_INFINITY;
        return Math.abs(new DOMMatrixReadOnly(getComputedStyle(track).transform).m41 + nextCard.offsetLeft);
      })).toBeLessThan(2);
      await page.evaluate(() => window.scrollTo(0, 0));
    }
  }
  else if (label === "signup") await expect(page.locator(".auth-panel h1")).toHaveText("Make an entrance.");
  else if (label === "login") await expect(page.locator(".auth-panel h1")).toHaveText("Welcome back.");
  else if (label === "dashboard") {
    await expect(page.getByRole("heading", { name: "Good things start here." })).toBeVisible();
    await expect(page.getByText("Loading your workspace…")).toHaveCount(0);
    await expect(page.locator(".metric-grid")).toBeVisible();
  }
  else if (label === "organization-settings")
    await expect(page.getByRole("heading", { name: "Organization settings." })).toBeVisible();
  else if (label === "event-new") await expect(page.getByRole("heading", { name: "Start with the details." })).toBeVisible();
  else if (label === "event-editor") {
    await expect(page.getByRole("heading", { name: "Shape your event." })).toBeVisible();
    await expect(page.locator(".editor-loading")).toHaveCount(0);
    await expect(page.locator(".form-layout input").first()).toHaveValue("Visual Review");
    await expect(page.locator(".event-builder")).toBeVisible();
  }
  else if (label === "private-preview" || label === "public-event") await expect(page.locator("[data-landing-template] .public-hero h1")).toBeVisible();
  else if (label === "participants") await expect(page.locator(".participant-table tbody tr")).toHaveCount(1);
  else if (label === "confirmation") await expect(page.getByRole("heading", { name: "Your place is confirmed." })).toBeVisible();
  const overflow = await page.evaluate(() => ({
    viewportWidth: document.documentElement.clientWidth,
    contentWidth: document.documentElement.scrollWidth,
    delta: document.documentElement.scrollWidth - document.documentElement.clientWidth,
  }));
  const pagePerformance = await page.evaluate(() => {
    const navigation = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined;
    const resources = performance.getEntriesByType("resource") as PerformanceResourceTiming[];
    const images = [...document.images];
    return {
      responseStartMs: Math.round(navigation?.responseStart ?? 0),
      domContentLoadedMs: Math.round(navigation?.domContentLoadedEventEnd ?? 0),
      loadMs: Math.round(navigation?.loadEventEnd ?? 0),
      resourceTransferBytes: resources.reduce((total, resource) => total + resource.transferSize, 0),
      imageCount: images.length,
      imageLoadedCount: images.filter((image) => image.complete && image.naturalWidth > 0).length,
    };
  });
  const unlabeledControls = await page.evaluate(() => {
    const visible = (element: HTMLElement) => !!(element.offsetWidth || element.offsetHeight || element.getClientRects().length);
    return [...document.querySelectorAll<HTMLElement>("input:not([type=hidden]),textarea,select,button")]
      .filter(visible)
      .filter((element) => {
        const reference = element.getAttribute("aria-labelledby")?.split(/\s+/).map((id) => document.getElementById(id)?.textContent ?? "").join(" ").trim();
        const label = element.getAttribute("aria-label") || reference || element.getAttribute("title") ||
          ("labels" in element ? [...((element as HTMLInputElement).labels ?? [])].map((item) => item.textContent).join(" ").trim() : "") ||
          (element instanceof HTMLButtonElement ? (element.innerText.trim() || element.textContent?.trim() || "") : "");
        return !label;
      })
      .map((element) => ({ tag: element.tagName.toLowerCase(), type: element.getAttribute("type"), className: element.className, id: element.id, text: element.textContent?.trim(), innerText: element.innerText?.trim(), ariaLabel: element.getAttribute("aria-label"), html: element.outerHTML.slice(0, 240), placeholder: element.getAttribute("placeholder") }));
  });
  if (screenshot) await page.screenshot({ path: `${output}/${label}-${viewport.width}.png`, fullPage: true, caret: "initial", animations: "disabled", style: "nextjs-portal { visibility:hidden!important }" });
  return { route: path, requestedViewport: viewport.width, requestedViewportHeight: viewport.height, ...overflow, performance: pagePerformance, unlabeledControls };
}

test("audit every major route at all assignment viewport sizes", async ({ page }) => {
  test.setTimeout(480000);
  await mkdir(output, { recursive: true });
  const browserErrors: string[] = [];
  const failedAppResponses: Array<{ url: string; status: number; method: string }> = [];
  const failedAppRequests: Array<{ url: string; method: string; failure: string | null }> = [];
  const abortedAppRequests: Array<{ url: string; method: string }> = [];
  page.on("pageerror", (error) => browserErrors.push(error.message));
  page.on("response", (response) => {
    if (response.url().startsWith("http://127.0.0.1:3100/") && response.status() >= 400)
      failedAppResponses.push({ url: response.url(), status: response.status(), method: response.request().method() });
  });
  page.on("requestfailed", (request) => {
    if (!request.url().startsWith("http://127.0.0.1:3100/")) return;
    const failure = request.failure()?.errorText ?? null;
    if (failure === "net::ERR_ABORTED")
      abortedAppRequests.push({ url: request.url(), method: request.method() });
    else failedAppRequests.push({ url: request.url(), method: request.method(), failure });
  });
  const results: Array<Awaited<ReturnType<typeof captureRoute>>> = [];
  for (const viewport of auditViewports) {
    for (const [label, path] of [["marketing", "/"], ["signup", "/signup"], ["login", "/login"]]) {
      results.push(await captureRoute(page, path, label, viewport, viewport.width === 1440 || viewport.width === 390));
    }
  }

  const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const email = `visual-${suffix}@example.test`;
  const signup = await page.request.post("/api/auth/register", {
    data: { name: "Visual Audit Studio", email, phone: "+1 415 555 0100", password: "visual-audit-password-2026" },
  });
  expect(signup.status()).toBe(201);
  const starts = new Date(Date.now() + 10 * 86400000);
  const created = await page.request.post("/api/events", {
    data: {
      name: "Visual Review",
      description: "A production readiness walkthrough event.",
      category: "Community",
      venue: "North Hall",
      mode: "In person",
      organizerName: "Visual Audit Studio",
      organizerEmail: email,
      organizerPhone: "+1 415 555 0100",
      startsAt: starts.toISOString(),
      endsAt: new Date(starts.getTime() + 3600000).toISOString(),
      capacity: 5,
      themeColor: "#b8fc68",
      pageConfig: { template: "editorial", headline: "A gathering worth remembering.", highlights: ["Good people"], sections: ["About the event", "Venue details", "FAQs"], content: { "About the event": "A place to meet.", "Venue details": "North Hall", FAQs: "Doors open at six." } },
      formConfig: [
        { id: "full-name", label: "Full name", type: "text", required: true, options: [], identityRole: "name" },
        { id: "email", label: "Email address", type: "email", required: true, options: [], identityRole: "email" },
      ],
      tickets: [{ name: "General admission", capacity: 5 }],
    },
  });
  expect(created.status()).toBe(201);
  const { event: createdEvent } = await created.json();
  const owned = await page.request.get(`/api/events/${createdEvent.id}`);
  const { event } = await owned.json();
  await page.request.post(`/api/events/${event.id}/publish`, { data: { published: true } });
  const registered = await page.request.post(`/api/public/events/${event.slug}/register`, {
    data: { ticketId: event.tickets[0].id, answers: { "full-name": "Audit Visitor", email: `visitor-${suffix}@example.test` } },
  });
  expect(registered.status()).toBe(201);
  const { registration } = await registered.json();

  const routes = [
    ["dashboard", "/dashboard"],
    ["organization-settings", "/organization/settings"],
    ["event-new", "/events/new"],
    ["event-editor", `/events/${event.id}`],
    ["private-preview", `/events/${event.id}/preview`],
    ["participants", `/events/${event.id}/participants`],
    ["public-event", `/event/${event.slug}`],
    ["confirmation", `/confirmation/${registration.confirmationToken}`],
  ] as const;
  for (const viewport of auditViewports) {
    for (const [label, path] of routes) {
      results.push(await captureRoute(page, path, label, viewport, viewport.width === 1440 || viewport.width === 390));
    }
  }

  await writeFile("outputs/eventra-production-audit/route-checks.json", JSON.stringify({ results, browserErrors, failedAppResponses, failedAppRequests, abortedAppRequests }, null, 2));
  expect(browserErrors, "browser runtime errors across audited routes").toEqual([]);
  expect(failedAppResponses, "unexpected failing application responses across audited routes").toEqual([]);
  expect(failedAppRequests, "failed application requests across audited routes").toEqual([]);
  expect(results.filter((result) => result.delta > 1), "horizontal overflow by route and viewport").toEqual([]);
  expect(results.flatMap((result) => result.unlabeledControls.map((control) => ({ route: result.route, viewport: result.requestedViewport, ...control }))), "accessible names for visible form controls and buttons").toEqual([]);
});
