import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { randomUUID } from "node:crypto";

async function checkAccessibility(page: Page, route: string) {
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(800);
  const result = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();
  expect.soft(result.violations.map(({ id, impact, nodes }) => ({
    id, impact, elements: nodes.map((node) => ({ target: node.target, summary: node.failureSummary })),
  })), route).toEqual([]);
}

test("marketing homepage passes automated accessibility checks", async ({ page }) => {
  test.setTimeout(120_000);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
  await checkAccessibility(page, "/");
  await page.keyboard.press("Tab");
  await expect(page.locator(":focus-visible")).toHaveCount(1);
});

test("authentication and workspace pages pass automated accessibility checks", async ({ page }) => {
  test.setTimeout(180_000);
  await page.emulateMedia({ reducedMotion: "reduce" });
  const hydrationErrors: string[] = [];
  page.on("console", (message) => {
    if (/hydration|hydrated but|didn't match/i.test(message.text())) hydrationErrors.push(message.text());
  });
  for (const route of ["/login", "/signup"]) {
    await page.goto(route);
    await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
    await checkAccessibility(page, route);
  }
  const signup = await page.request.post("/api/auth/register", { data: {
    name: "Accessibility studio", email: `a11y-${randomUUID()}@example.test`,
    phone: "+1 415 555 0100", password: "accessibility-test-password",
  } });
  expect(signup.status()).toBe(201);
  for (const route of ["/dashboard", "/events", "/calendar", "/templates", "/organization/settings", "/appearance"]) {
    await page.goto(route);
    await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
    await checkAccessibility(page, route);
  }
  expect(hydrationErrors).toEqual([]);
});
