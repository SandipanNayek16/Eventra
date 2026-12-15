import { expect, test } from "@playwright/test";
import { randomUUID } from "node:crypto";

test("template stack keeps all five previews and can return to the grid", async ({ page }) => {
  const signup = await page.request.post("/api/auth/register", {
    data: {
      name: "Creative Effects Studio",
      email: `effects-${randomUUID()}@example.test`,
      phone: "+1 415 555 0100",
      password: "creative-effects-test-password",
    },
  });
  expect(signup.status()).toBe(201);
  await page.goto("/templates");
  await page.getByRole("button", { name: "Scroll stack" }).click();
  await expect(page.locator(".template-scroll-stack")).toBeVisible();
  await expect(page.locator(".template-scroll-stack .ws-template")).toHaveCount(5);
  await page.getByRole("button", { name: "Grid", exact: true }).click();
  await expect(page.locator(".ws-event-grid .ws-template")).toHaveCount(5);
});

test("reduced motion keeps the homepage heading and authentication usable", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "One shared feeling." })).toBeVisible();
  await expect(page.locator(".pressure-heading")).toHaveCount(0);
  await page.goto("/login");
  await expect(page.getByRole("heading", { name: "Welcome back." })).toBeVisible();
  await expect(page.locator(".auth-atmosphere")).toHaveCount(0);
  await expect(page.getByLabel("Work email")).toBeVisible();
});
