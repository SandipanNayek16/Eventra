import { expect, test } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { mkdir } from "node:fs/promises";
import sharp from "sharp";

test("capture the existing template hero previews", async ({ page }) => {
  test.skip(process.env.EVENTRA_CAPTURE_TEMPLATE_PREVIEWS !== "1", "Opt-in template asset capture.");
  test.setTimeout(120_000);
  const signup = await page.request.post("/api/auth/register", { data: {
    name: "Template capture", email: `templates-${randomUUID()}@example.test`,
    phone: "+1 415 555 0100", password: "workspace-test-password-2026",
  } });
  expect(signup.status()).toBe(201);
  await mkdir("public/templates", { recursive: true });
  await page.setViewportSize({ width: 1200, height: 800 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const template of ["obsidian", "pulse", "editorial", "poster", "minimal"]) {
    await page.goto(`/templates/${template}`);
    const hero = page.locator(".public-hero");
    await expect(hero).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    const image = await hero.screenshot({ animations: "disabled" });
    await sharp(image).resize(720, 405, { fit: "cover", position: "centre" })
      .webp({ quality: 85 }).toFile(`public/templates/${template}.webp`);
  }
});
