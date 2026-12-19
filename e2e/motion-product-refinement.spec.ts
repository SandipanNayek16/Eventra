import { expect, test } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { copyFile, mkdir } from "node:fs/promises";

test.use({ video: "on" });

test("dashboard artwork and chart remain usable through changes", async ({ page }) => {
  test.setTimeout(120_000);
  const signup = await page.request.post("/api/auth/register", { data: {
    name: "Motion fixture", email: `motion-${randomUUID()}@example.test`,
    phone: "+1 415 555 0100", password: "workspace-test-password-2026",
  } });
  expect(signup.status()).toBe(201);
  await mkdir("docs/motion-product-refinement", { recursive: true });
  const screenshot = { fullPage: true, animations: "disabled" as const, style: "nextjs-portal { display: none !important; }" };
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/dashboard");
  await expect(page.getByRole("heading", { name: "Capacity not configured" })).toBeVisible();
  await page.screenshot({ path: "docs/motion-product-refinement/empty-desktop.png", ...screenshot });
  await page.setViewportSize({ width: 390, height: 844 });
  const copy = await page.locator(".dash-welcome > div:first-child").boundingBox();
  const art = await page.locator(".ws-ticket-stage").boundingBox();
  expect(art!.y).toBeGreaterThanOrEqual(copy!.y + copy!.height);
  await page.screenshot({ path: "docs/motion-product-refinement/empty-mobile.png", ...screenshot });

  const starts = new Date(Date.now() + 86400000);
  const created = await page.request.post("/api/events", { data: {
    name: "Motion fixture event", description: "Isolated event for motion verification.",
    category: "Technology", venue: "Test hall", mode: "In person",
    organizerName: "Motion fixture", organizerEmail: "host@example.test", organizerPhone: "+1 415 555 0100",
    timeZone: "UTC", startsAt: starts.toISOString(),
    endsAt: new Date(starts.getTime() + 3600000).toISOString(), capacity: 80,
    pageConfig: { headline: "Motion fixture event", highlights: [], sections: [], content: {} },
    formConfig: [
      { id: "name", label: "Name", type: "text", required: true, options: [], identityRole: "name" },
      { id: "email", label: "Email", type: "email", required: true, options: [], identityRole: "email" },
    ], tickets: [{ name: "General", capacity: 80 }],
  } });
  expect(created.status()).toBe(201);
  const { event } = await created.json();
  const { event: details } = await (await page.request.get(`/api/events/${event.id}`)).json();
  await expect.poll(async () => {
    const current = await (await page.request.get(`/api/events/${event.id}`)).json();
    if (current.event.isPublished) return true;
    const response = await page.request.post(`/api/events/${event.id}/publish`, { data: { published: true } });
    return response.ok();
  }, { timeout: 20_000, intervals: [500, 1000, 2000] }).toBeTruthy();
  const registration = await page.request.post(`/api/public/events/${details.slug}/register`, {
    headers: { "Idempotency-Key": randomUUID() },
    data: { ticketId: details.tickets[0].id, answers: { name: "Sample attendee", email: `guest-${randomUUID()}@example.test` } },
  });
  expect(registration.status()).toBe(201);
  await page.reload();
  await expect(page.getByRole("link", { name: /Motion fixture event/ }).first()).toBeVisible();
  await page.screenshot({ path: "docs/motion-product-refinement/populated-mobile.png", ...screenshot });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.screenshot({ path: "docs/motion-product-refinement/populated-desktop.png", ...screenshot });
  let release!: () => void;
  const gate = new Promise<void>((resolve) => { release = resolve; });
  await page.route("**/api/workspace/analytics?**", async (route) => {
    await gate;
    await route.continue();
  });
  await page.getByRole("button", { name: "7D" }).click();
  await expect(page.getByText(/Updating registration history/)).toBeVisible();
  await page.getByRole("button", { name: "90D" }).click();
  await expect(page.locator(".ws-trend")).toBeVisible();
  release();
  await expect(page.getByText(/Updating registration history/)).toHaveCount(0);
  await page.keyboard.press("Control+k");
  await expect(page.getByPlaceholder("Search events or pages…")).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog", { name: "Command palette" })).toHaveCount(0);
  await page.getByRole("button", { name: "30D" }).click();
  const chartSlider = page.getByRole("slider", { name: "Explore data points" });
  await chartSlider.focus();
  await chartSlider.press("ArrowRight");
  await expect(chartSlider).toHaveAttribute("aria-valuetext", /registrations/);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await chartSlider.press("ArrowRight");
  await expect(chartSlider).toHaveAttribute("aria-valuetext", /registrations/);
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.mouse.move(1050, 210, { steps: 18 });
  await page.mouse.move(920, 260, { steps: 12 });
  await page.goto(`/events/${event.id}/analytics`);
  const eventSlider = page.getByRole("slider", { name: "Explore data points" });
  await expect(eventSlider).toBeVisible();
  await eventSlider.focus();
  await eventSlider.press("ArrowRight");
  await expect(eventSlider).toHaveAttribute("aria-valuetext", /registrations/);
  await page.waitForTimeout(350);
  const video = page.video();
  await page.close();
  if (video) await copyFile(await video.path(), "docs/motion-product-refinement/dashboard-interaction.webm");
});
