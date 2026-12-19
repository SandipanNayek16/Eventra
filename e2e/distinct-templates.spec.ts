import { expect, test } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { eventTemplatePresets } from "../src/lib/event-template-presets";

test("editorial, poster and minimal have distinct responsive compositions", async ({ page }) => {
  test.setTimeout(120_000);
  const signup = await page.request.post("/api/auth/register", { data: {
    name: "Template layouts", email: `layouts-${randomUUID()}@example.test`,
    phone: "+1 415 555 0100", password: "workspace-test-password-2026",
  } });
  expect(signup.status()).toBe(201);

  for (const width of [1200, 390]) {
    await page.setViewportSize({ width, height: 850 });
    for (const template of ["editorial", "poster", "minimal"]) {
      await page.goto(`/templates/${template}`);
      const hero = page.locator(`.landing-template-${template} .public-hero`);
      await expect(hero.getByRole("heading", { name: eventTemplatePresets[template as "editorial" | "poster" | "minimal"].sampleName })).toBeVisible();
      const art = await hero.locator(".template-hero-art").boundingBox();
      const copy = await hero.locator(".public-hero-content").boundingBox();
      expect(art).not.toBeNull();
      expect(copy).not.toBeNull();
      if (width === 1200) {
        if (template === "editorial") expect(art!.x + art!.width).toBeLessThanOrEqual(copy!.x + 1);
        else expect(copy!.x + copy!.width).toBeLessThanOrEqual(art!.x + 1);
      } else if (template === "editorial") {
        expect(art!.y + art!.height).toBeLessThanOrEqual(copy!.y + 1);
      } else {
        expect(copy!.y + copy!.height).toBeLessThanOrEqual(art!.y + 1);
      }
      expect(await hero.evaluate((element) => element.scrollWidth <= element.clientWidth + 1)).toBeTruthy();
    }
  }
});

test("new events receive the selected template's editable event plan", async ({ page }) => {
  test.setTimeout(120_000);
  const signup = await page.request.post("/api/auth/register", { data: {
    name: "Template plans", email: `plans-${randomUUID()}@example.test`,
    phone: "+1 415 555 0100", password: "workspace-test-password-2026",
  } });
  expect(signup.status()).toBe(201);
  for (const template of ["obsidian", "pulse", "editorial", "poster", "minimal"] as const) {
    await page.goto(`/events/new?template=${template}`);
    await expect(page.locator("#event-category")).toHaveValue(eventTemplatePresets[template].category);
    await expect(page.locator("#page-headline")).toHaveValue(eventTemplatePresets[template].headline);
  }
});

test("template registration links reach the appropriate panel", async ({ page }) => {
  test.setTimeout(120_000);
  const signup = await page.request.post("/api/auth/register", { data: {
    name: "Template navigation", email: `navigation-${randomUUID()}@example.test`,
    phone: "+1 415 555 0100", password: "workspace-test-password-2026",
  } });
  expect(signup.status()).toBe(201);
  for (const template of ["obsidian", "pulse", "editorial", "poster", "minimal"] as const) {
    await page.goto(`/templates/${template}`);
    const landing = page.locator(`.landing-template-${template}`);
    await landing.getByRole("link", { name: "Registration" }).click();
    await expect(page).toHaveURL(/#event-registration$/);
    await expect(landing.getByRole("heading", { name: "Your registration panel" })).toBeVisible();
    await landing.getByRole("link", { name: "Explore details" }).click();
    await expect(page).toHaveURL(/#event-details$/);
  }
});
