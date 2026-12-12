import { expect, test } from "@playwright/test";
import { motionPatterns } from "../src/lib/motion-patterns.mjs";

test("the 100 motion studies each render a target and run their own replay", async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto("/motion-lab");
  await expect(page.getByRole("heading", { name: "One hundred ways to move." })).toBeVisible();
  await expect(page.locator("[data-motion-pattern-count]")).toHaveAttribute("data-motion-pattern-count", "100");
  await expect(page.locator("[data-motion-pattern-card]")).toHaveCount(100);
  await page.addStyleTag({ content: "html,body,* { scroll-behavior: auto !important; }" });
  expect(motionPatterns).toHaveLength(100);
  expect(new Set(motionPatterns.map((pattern) => pattern.name)).size).toBe(100);
  expect(new Set(motionPatterns.map((pattern) => JSON.stringify(pattern.frames))).size).toBe(100);

  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  const playbackResults = await page.evaluate((patterns) => patterns.map((pattern) => {
    const card = document.querySelector<HTMLElement>(`[data-pattern-id="${pattern.id}"]`);
    const button = card?.querySelector<HTMLButtonElement>("[data-pattern-replay]");
    const target = card?.querySelector<HTMLElement | SVGElement>(`[data-motion-target="${pattern.subject}"]`);
    if (!card || !button || !target) throw new Error(`Pattern ${pattern.id} is missing its replay control or target.`);
    if (!target.getClientRects().length) throw new Error(`Pattern ${pattern.id} has no visible target.`);
    button.click();
    return { id: pattern.id, activeAnimations: target.getAnimations().length };
  }), motionPatterns);
  expect(playbackResults).toHaveLength(100);
  expect(playbackResults.filter((result) => result.activeAnimations === 0), "every pattern should start a distinct WAAPI animation").toEqual([]);
  await expect(page.locator('[data-pattern-id="100"] [data-pattern-replay]')).toHaveAttribute("aria-pressed", "true");
  expect(errors).toEqual([]);

  await page.emulateMedia({ reducedMotion: "reduce" });
  const reducedMotionPattern = motionPatterns[0];
  const reducedMotionCard = page.locator(`[data-pattern-id="${reducedMotionPattern.id}"]`);
  const reducedMotionTarget = reducedMotionCard.locator(`[data-motion-target="${reducedMotionPattern.subject}"]`);
  await reducedMotionCard.locator("[data-pattern-replay]").click();
  await expect(page.locator(".motion-pattern-filters p[aria-live]")).toContainText("static preview shown because reduced motion is enabled");
  expect(await reducedMotionTarget.evaluate((element) => element.getAnimations().length)).toBe(0);
});
