import { expect, test } from "@playwright/test";
import { randomUUID } from "node:crypto";

test("workspace highlights respect pointer and reduced motion preferences", async ({ page }) => {
  const response = await page.request.post("/api/auth/register", {
    data: {
      name: "Motion verification",
      email: `motion-${randomUUID()}@example.test`,
      phone: "+1 415 555 0100",
      password: "workspace-test-password-2026",
    },
  });
  expect(response.status()).toBe(201);
  await page.goto("/dashboard");
  await expect(page.locator("html")).toHaveAttribute("data-surface-light-ready", "true");
  const card = page.locator(".ws-kpi-link").first();
  await expect(card).toBeVisible();
  await card.hover();
  await expect(card).toHaveAttribute("data-light-active", "");
  await expect.poll(() => card.evaluate((element) => (element as HTMLElement).style.getPropertyValue("--light-x"))).not.toBe("");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(card).not.toHaveAttribute("data-light-active", "");
  await card.hover();
  await expect(card.locator(".surface-light")).toBeHidden();
  await expect(card).not.toHaveAttribute("data-light-active", "");
});

test("dashboard refreshes real activity on focus and ignores another workspace", async ({ page }) => {
  const signup = await page.request.post("/api/auth/register", { data: {
    name: "Activity verification", email: `activity-${randomUUID()}@example.test`,
    phone: "+1 415 555 0100", password: "workspace-test-password-2026",
  } });
  expect(signup.status()).toBe(201);
  const snapshot = await (await page.request.get("/api/dashboard")).json();
  await page.goto("/dashboard");
  await expect(page.locator("html")).toHaveAttribute("data-surface-light-ready", "true");
  await expect(page.getByText("Your activity will appear here when people register.")).toBeVisible();
  const activity = { id: "test-registration", fullName: "Alex Activity",
    createdAt: snapshot.asOf, ticket: { name: "General" }, event: { id: "test-event", name: "Test event" } };
  let otherWorkspace = false;
  let requests = 0;
  await page.route("**/api/dashboard", (route) => {
    requests++;
    return route.fulfill({ json: {
      ...snapshot, organization: otherWorkspace ? { ...snapshot.organization, id: "other" } : snapshot.organization,
      recent: [otherWorkspace ? { ...activity, fullName: "Other workspace" } : activity],
    } });
  });
  // Server-rendered content can appear before the focus listener is hydrated.
  await expect.poll(async () => {
    if (!requests) await page.evaluate(() => window.dispatchEvent(new Event("focus")));
    return requests;
  }).toBeGreaterThan(0);
  await expect(page.getByText("Alex Activity")).toBeVisible();
  otherWorkspace = true;
  const refreshed = page.waitForResponse("**/api/dashboard");
  await page.evaluate(() => window.dispatchEvent(new Event("focus")));
  await refreshed;
  await expect(page.getByText("Other workspace")).toHaveCount(0);
  await expect(page.getByText("Alex Activity")).toBeVisible();
});
