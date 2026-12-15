import { expect, test } from "@playwright/test";
import { randomUUID } from "node:crypto";

// Exercise failure handling using the browser's renderer. This does not
// establish hardware GPU performance.
test("simulated shader failure leaves authentication usable", async ({ page }) => {
  await page.addInitScript(() => {
    if (typeof WebGL2RenderingContext === "undefined") return;
    const originalParameter = WebGL2RenderingContext.prototype.getParameter;
    WebGL2RenderingContext.prototype.getParameter = function (parameter: number) {
      return parameter === 37446 ? "Simulated renderer" : originalParameter.call(this, parameter);
    };
    const originalProgramParameter = WebGL2RenderingContext.prototype.getProgramParameter;
    WebGL2RenderingContext.prototype.getProgramParameter = function (program, parameter) {
      return parameter === this.LINK_STATUS ? false : originalProgramParameter.call(this, program, parameter);
    };
    window.addEventListener("eventra:graphics-failure", () => {
      document.documentElement.dataset.simulatedGraphicsFailure = "true";
    });
  });
  await page.goto("/login");
  const available = await page.evaluate(() => !!document.createElement("canvas").getContext("webgl2"));
  test.skip(!available, "WebGL 2 is unavailable in this browser.");
  await expect(page.locator("html")).toHaveAttribute("data-simulated-graphics-failure", "true", { timeout: 15000 });
  await expect(page.getByLabel("Work email")).toBeEditable();
  await expect(page.locator(".auth-atmosphere canvas")).toHaveCount(0);
});

test("simulated renderer context loss replaces the gauge and releases it on navigation", async ({ page }) => {
  await page.addInitScript(() => {
    if (typeof WebGL2RenderingContext === "undefined") return;
    const original = WebGL2RenderingContext.prototype.getParameter;
    WebGL2RenderingContext.prototype.getParameter = function (parameter: number) {
      return parameter === 37446 ? "Simulated renderer" : original.call(this, parameter);
    };
  });
  await page.goto("/");
  const available = await page.evaluate(() => !!document.createElement("canvas").getContext("webgl2"));
  test.skip(!available, "WebGL 2 is unavailable in this browser.");
  const signup = await page.request.post("/api/auth/register", { data: {
    name: "Graphics simulation studio", email: `graphics-${randomUUID()}@example.test`,
    phone: "+1 415 555 0100", password: "graphics-simulation-password",
  } });
  expect(signup.status()).toBe(201);
  const created = await page.request.post("/api/events", { data: {
    name: "Gauge sample event", description: "Isolated graphics measurement",
    category: "Community", venue: "Test hall", mode: "In person",
    organizerName: "Graphics simulation studio", organizerEmail: "host@example.test",
    organizerPhone: "+1 415 555 0100",
    startsAt: new Date(Date.now() + 86400000).toISOString(),
    endsAt: new Date(Date.now() + 90000000).toISOString(),
    timeZone: "UTC", capacity: 4,
    pageConfig: { headline: "Gauge sample event", highlights: [], sections: ["About the event"], content: { "About the event": "Isolated test" } },
    formConfig: [
      { id: "name", label: "Name", type: "text", required: true, options: [], identityRole: "name" },
      { id: "email", label: "Email", type: "email", required: true, options: [], identityRole: "email" },
    ],
    tickets: [{ name: "General", capacity: 4 }],
  } });
  expect(created.status()).toBe(201);
  const { event } = await created.json();
  const details = await page.request.get(`/api/events/${event.id}`);
  const { event: fullEvent } = await details.json();
  const published = await page.request.post(`/api/events/${event.id}/publish`, { data: { published: true } });
  expect(published.ok()).toBeTruthy();
  const registration = await page.request.post(`/api/public/events/${fullEvent.slug}/register`, {
    headers: { "Idempotency-Key": randomUUID() },
    data: { ticketId: fullEvent.tickets[0].id, answers: { name: "Gauge attendee", email: `gauge-${randomUUID()}@example.test` } },
  });
  expect(registration.status()).toBe(201);
  await page.goto("/dashboard");
  const canvas = page.locator(".capacity-gauge canvas");
  await expect(canvas).toBeAttached({ timeout: 15000 });
  await canvas.scrollIntoViewIfNeeded();
  const sampleFrames = () => page.evaluate(() => new Promise<number>((resolve) => {
    const intervals: number[] = [];
    let previous = 0;
    const frame = (now: number) => {
      if (previous) intervals.push(now - previous);
      previous = now;
      if (intervals.length === 20) {
        intervals.sort((a, b) => a - b);
        resolve(intervals[18]);
      } else requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  }));
  const sloshP95 = await sampleFrames();
  const lost = await canvas.evaluate((element: HTMLCanvasElement) => {
    const extension = element.getContext("webgl2")?.getExtension("WEBGL_lose_context");
    extension?.loseContext();
    return !!extension;
  });
  test.skip(!lost, "Context loss extension is unavailable.");
  await expect(page.locator(".ws-capacity-liquid")).toBeVisible();
  const svgP95 = await sampleFrames();
  console.info("Simulated renderer gauge frame intervals", { sloshP95, svgP95 });
  await page.getByRole("link", { name: "Templates", exact: true }).first().click();
  await expect(canvas).toHaveCount(0);
});
