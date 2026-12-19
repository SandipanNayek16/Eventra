import { expect, test } from "@playwright/test";
import { randomUUID } from "node:crypto";
import sharp from "sharp";

test("authentication, template handoff and image upload feedback", async ({ page }) => {
  test.setTimeout(120_000);
  const email = `feedback-${randomUUID()}@example.test`;
  const password = "workspace-test-password-2026";
  const signup = await page.request.post("/api/auth/register", {
    data: { name: "Feedback fixture", email, password, phone: "+1 415 555 0100" },
  });
  expect(signup.status()).toBe(201);
  await page.context().clearCookies();
  await page.goto("/login");
  await page.getByLabel("Work email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Sign in to Eventra" }).click();
  await expect(page.getByRole("heading", { name: "Make it a moment." })).toBeVisible();
  await page.goto("/templates");
  await page.getByRole("link", { name: "Preview template" }).first().click();
  await expect(page).toHaveURL(/\/templates\/obsidian$/, { timeout: 30_000 });
  await expect(page.locator("[data-template-preview-art] img")).toBeVisible({ timeout: 30_000 });
  await page.goto("/events/new");
  const image = await sharp({ create: { width: 32, height: 32, channels: 3, background: "#c4ff70" } }).png().toBuffer();
  let release!: () => void;
  const gate = new Promise<void>((resolve) => { release = resolve; });
  await page.route("**/api/uploads", async (route) => { await gate; await route.continue(); });
  await page.getByLabel("Upload event banner").setInputFiles({ name: "banner.png", mimeType: "image/png", buffer: image });
  await expect(page.getByRole("progressbar", { name: "Banner upload progress" })).toBeVisible();
  release();
  await expect(page.getByRole("progressbar", { name: "Banner upload progress" })).toHaveCount(0);
  await expect(page.getByLabel("Event banner URL")).not.toHaveValue("");
});
