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
