import { expect, test } from "@playwright/test";
import { randomUUID } from "node:crypto";

test("dashboard navigation keeps the workspace background while loading", async ({ page }) => {
  const signup = await page.request.post("/api/auth/register", {
    data: {
      name: "Loading test",
      email: `loading-${randomUUID()}@example.test`,
      phone: "+1 415 555 0100",
      password: "workspace-test-password-2026",
    },
  });
  expect(signup.status()).toBe(201);
  let release!: () => void;
  const delayed = new Promise<void>((resolve) => { release = resolve; });
  await page.route("**/dashboard*", async (route) => {
    if (route.request().headers()["rsc"] === "1") await delayed;
    await route.continue();
  });
  try {
    await page.goto("/events");
    await expect(page.locator(".ws-shell")).toHaveAttribute("data-theme", "dark");
    await page.getByRole("link", { name: "Overview", exact: true }).click({ noWaitAfter: true });
    const layer = page.locator(".route-dashboard");
    await expect(layer).toHaveCSS("background-color", "rgb(9, 13, 11)");
    await expect(page.locator(".ws-sidebar")).toBeVisible();
  } finally {
    release();
  }
  await expect(page.getByRole("heading", { name: "Make it a moment." })).toBeVisible();
});
