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
  await page.setViewportSize({ width: 960, height: 800 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  const templates = process.env.EVENTRA_CAPTURE_DISTINCT_TEMPLATES === "1"
    ? ["editorial", "poster", "minimal"]
    : ["obsidian", "pulse", "editorial", "poster", "minimal"];
  for (const template of templates) {
    await page.goto(`/templates/${template}`);
    const hero = page.locator(".public-hero");
    await expect(hero).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    const image = await hero.screenshot({ animations: "disabled" });
    await sharp(image).resize(720, 405, { fit: "cover", position: "centre" })
      .webp({ quality: 85 }).toFile(`public/templates/${template}.webp`);
  }
});
