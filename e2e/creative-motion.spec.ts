import { expect, test } from "@playwright/test";
import { mkdir } from "node:fs/promises";

const evidence = process.env.EVENTRA_EVIDENCE_DIR ?? "test-results/creative-motion";

test("cinematic opening, horizontal event story, and mobile fallback", async ({ page }) => {
  await mkdir(evidence, { recursive: true });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.addInitScript(() => sessionStorage.removeItem("eventra:opening-seen"));
  await page.goto("/", { waitUntil: "domcontentloaded" });

  const opening = page.locator(".brand-opening");
  await expect(opening).toBeVisible({ timeout: 8000 });
  await page.screenshot({ path: `${evidence}/opening-desktop.png`, animations: "disabled", style: ".marketing-cursor{visibility:hidden!important}" });
  // The readiness-gated opening may finish during screenshot capture; Escape
  // remains a reliable accessible skip path in either state.
  await page.keyboard.press("Escape");
  await expect(opening).toHaveCount(0);
  await page.waitForFunction(() => document.querySelector(".marketing")?.getAttribute("data-hero-intro") === "complete");
  await page.screenshot({ path: `${evidence}/marketing-hero-desktop.png`, animations: "disabled", style: ".marketing-cursor{visibility:hidden!important}" });
  if (await page.locator(".hero-scene canvas").count()) {
    const canvas = page.locator(".hero-scene canvas");
    const scene = page.locator(".hero-scene-canvas");
    await expect.poll(async () => Number(await scene.getAttribute("data-portal-morph"))).toBeLessThan(0.08);
    await page.evaluate(() => window.scrollTo(0, window.innerHeight * 0.95));
    await expect.poll(async () => Number(await scene.getAttribute("data-portal-morph"))).toBeGreaterThan(0.9);
    await page.screenshot({ path: `${evidence}/portal-to-pass-morph.png`, animations: "disabled", style: ".marketing-cursor{visibility:hidden!important}" });
    await page.evaluate(() => window.scrollTo(0, 0));
    await expect.poll(async () => Number(await scene.getAttribute("data-portal-morph"))).toBeLessThan(0.08);
    await page.evaluate(() => {
      (window as Window & { eventraCanvasPointer?: boolean }).eventraCanvasPointer = false;
      document.querySelector(".hero-scene")?.addEventListener("pointermove", () => {
        (window as Window & { eventraCanvasPointer?: boolean }).eventraCanvasPointer = true;
      }, { once: true });
    });
    const box = await canvas.boundingBox();
    if (box) {
      await page.mouse.move(0, 0);
      await page.mouse.move(box.x + box.width * 0.55, box.y + box.height * 0.52);
    }
    await expect.poll(() => page.evaluate(() => (window as Window & { eventraCanvasPointer?: boolean }).eventraCanvasPointer)).toBe(true);
    await page.screenshot({ path: `${evidence}/image-distortion-hover.png`, animations: "disabled", style: ".marketing-cursor{visibility:hidden!important}" });
  }

  const story = page.locator("[data-horizontal-story]");
  await story.scrollIntoViewIfNeeded();
  await expect(story).toHaveClass(/is-horizontal/);
  await expect(page.locator("[data-collection-prev]")).toBeDisabled();
  await page.locator("[data-collection-next]").click();
  await expect(page.locator("[data-collection-index]")).toHaveText("02 / 03");
  await expect(page.locator("[data-collection-progress]")).not.toHaveAttribute("aria-valuenow", "0");
  await expect.poll(() => page.evaluate(() => {
    const track = document.querySelector<HTMLElement>("[data-horizontal-track]");
    const nextCard = track?.querySelectorAll<HTMLElement>(".event-edition")[1];
    if (!track || !nextCard) return Number.POSITIVE_INFINITY;
    return Math.abs(new DOMMatrixReadOnly(getComputedStyle(track).transform).m41 + nextCard.offsetLeft);
  })).toBeLessThan(2);
  await page.screenshot({ path: `${evidence}/event-story-desktop.png`, animations: "disabled", style: ".marketing-cursor{visibility:hidden!important}" });

  const footer = page.locator(".marketing footer");
  await footer.scrollIntoViewIfNeeded();
  await expect(footer.getByRole("link", { name: "Back to top" })).toBeVisible();
  await expect.poll(() => footer.locator("[data-footer-item]").first().evaluate((node) => Number(getComputedStyle(node).opacity))).toBeGreaterThan(0.99);
  await page.screenshot({ path: "test-results/footer-desktop.png", animations: "disabled", style: ".marketing-cursor{visibility:hidden!important}" });

  await page.setViewportSize({ width: 390, height: 844 });
  await page.evaluate(() => window.scrollTo(0, 0));
  await expect(story).not.toHaveClass(/is-horizontal/);
  await footer.scrollIntoViewIfNeeded();
  await expect(footer.getByRole("link", { name: "Back to top" })).toBeVisible();
  const footerBounds = await footer.boundingBox();
  expect(footerBounds).not.toBeNull();
  expect(footerBounds!.x).toBeGreaterThanOrEqual(0);
  expect(footerBounds!.x + footerBounds!.width).toBeLessThanOrEqual(390);
  await page.screenshot({ path: "test-results/footer-mobile.png", animations: "disabled", style: ".marketing-cursor{visibility:hidden!important}" });
  await page.evaluate(() => window.scrollTo(0, 0));
  const mobilePortal = page.locator(".hero-scene");
  await page.evaluate(() => window.scrollTo(0, window.innerHeight * 0.95));
  await expect.poll(() => mobilePortal.evaluate((node) => Number.parseFloat(getComputedStyle(node).getPropertyValue("--portal-progress")))).toBeGreaterThan(0.9);
  const mobileTicket = mobilePortal.locator(".hero-orb-ticket");
  await expect.poll(() => mobileTicket.evaluate((node) => Number.parseFloat(getComputedStyle(node).opacity))).toBeGreaterThan(0.9);
  const ticketBounds = await mobileTicket.boundingBox();
  expect(ticketBounds).not.toBeNull();
  expect(ticketBounds!.x).toBeGreaterThanOrEqual(0);
  expect(ticketBounds!.x + ticketBounds!.width).toBeLessThanOrEqual(390);
  await page.screenshot({ path: `${evidence}/portal-mobile-morph.png`, animations: "disabled", style: ".marketing-cursor{visibility:hidden!important}" });
  await page.evaluate(() => window.scrollTo(0, 0));
  await expect(page.locator(".event-collection-grid .event-edition")).toHaveCount(3);
  await page.screenshot({ path: `${evidence}/marketing-mobile-refined.png`, fullPage: true, animations: "disabled", style: ".marketing-cursor{visibility:hidden!important}" });

  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await expect(page.locator(".hero-scene canvas")).toHaveCount(0);
  await expect(page.locator(".hero-object-fallback")).toBeVisible();
  await page.screenshot({ path: `${evidence}/marketing-reduced-motion.png`, animations: "disabled", style: ".marketing-cursor{visibility:hidden!important}" });
});
