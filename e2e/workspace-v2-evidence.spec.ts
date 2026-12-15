import { expect, test } from "@playwright/test";
import { mkdir } from "node:fs/promises";
import { randomUUID } from "node:crypto";

test("capture workspace V2 screenshots and motion", async ({ browser }) => {
  test.skip(process.env.EVENTRA_CAPTURE_WORKSPACE_V2 !== "1", "Explicit evidence capture only.");
  test.setTimeout(180_000);
  const root = "docs/workspace-redesign-v2";
  await mkdir(root + "/screenshots", { recursive: true });
  await mkdir("test-results/workspace-video", { recursive: true });
  const viewport = { width: 1440, height: 900 };
  const context = await browser.newContext({
    baseURL: "http://127.0.0.1:3100", viewport,
    recordVideo: { dir: "test-results/workspace-video", size: viewport },
  });
  const page = await context.newPage();
  const screenshotStyle = "nextjs-portal { visibility: hidden !important }";
  const suffix = randomUUID().slice(0, 8);
  const email = `capture-${suffix}@example.test`;
  expect((await page.request.post("/api/auth/register", { data: {
    name: "Studio North", email, phone: "+1 415 555 0100", password: "workspace-test-password-2026",
  } })).status()).toBe(201);
  await page.goto("/dashboard");
  await expect(page.getByRole("heading", { name: "Make it a moment." })).toBeVisible();
  await page.waitForTimeout(500);
  await page.screenshot({ path: root + "/screenshots/empty-desktop.png", fullPage: true, style: screenshotStyle, animations: "disabled" });
  const names = ["Future Systems", "Sound Assembly", "Design Forum", "Past Conference"];
  for (const [index, name] of names.entries()) {
    const start = new Date(Date.now() + (index === 3 ? -7 : index + 2) * 86400000);
    const created = await page.request.post("/api/events", { data: {
      name, category: ["Technology", "Music", "Design", "Business"][index],
      venue: "North Hall", startsAt: start.toISOString(), endsAt: new Date(start.getTime() + 7200000).toISOString(),
      timeZone: "UTC", capacity: 100,
      pageConfig: { headline: name, highlights: [], sections: [], content: {} },
      formConfig: [
        { id: "name", label: "Name", type: "text", required: true, options: [], identityRole: "name" },
        { id: "email", label: "Email", type: "email", required: true, options: [], identityRole: "email" },
      ],
      tickets: [{ name: "General", capacity: 100 }],
    } });
    expect(created.status()).toBe(201);
    const { event } = await created.json();
    expect((await page.request.post(`/api/events/${event.id}/publish`, { data: { published: true } })).status()).toBe(200);
    if (index === 0) {
      const owned = (await (await page.request.get(`/api/events/${event.id}`)).json()).event;
      expect((await page.request.post(`/api/public/events/${event.slug}/register`, { data: {
        ticketId: owned.tickets[0].id, answers: { name: "Alex Morgan", email: `guest-${suffix}@example.test` },
      } })).status()).toBe(201);
    }
  }
  await page.goto("/dashboard");
  await expect(page.getByText("Recently completed events")).toBeVisible();
  await page.waitForTimeout(600);
  await page.screenshot({ path: root + "/screenshots/dashboard-desktop.png", fullPage: true, style: screenshotStyle, animations: "disabled" });
  await page.getByRole("button", { name: "7D", exact: true }).click();
  await page.waitForTimeout(500);
  await page.keyboard.press("Control+k");
  await page.getByPlaceholder("Search events or pages…").fill("Future");
  await expect(page.locator(".ws-palette").getByText("Future Systems", { exact: true })).toBeVisible();
  await page.keyboard.press("Escape");
  for (const [route, name] of [["/events", "events"], ["/calendar", "calendar"], ["/analytics", "analytics"], ["/organization/settings", "settings"]]) {
    await page.goto(route);
    await page.waitForTimeout(700);
    await page.screenshot({ path: root + `/screenshots/${name}-desktop.png`, fullPage: true, style: screenshotStyle, animations: "disabled" });
    if (name === "calendar") {
      await page.getByRole("button", { name: "Next month" }).click();
      await page.getByRole("button", { name: "Week", exact: true }).click();
      await page.getByRole("button", { name: "Next week" }).click();
    }
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/dashboard");
  await page.waitForTimeout(500);
  await page.screenshot({ path: root + "/screenshots/dashboard-mobile.png", fullPage: true, style: screenshotStyle, animations: "disabled" });
  const video = page.video();
  await context.close();
  expect(video).toBeTruthy();
  await video!.saveAs(root + "/workspace-interactions.webm");
  await video!.delete();
});
