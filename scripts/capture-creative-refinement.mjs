import { chromium } from "@playwright/test";
import { copyFile, mkdir } from "node:fs/promises";
import path from "node:path";

const [url, phase] = process.argv.slice(2);
const origin = new URL(url ?? "http://127.0.0.1:3100");
if (!["127.0.0.1", "localhost"].includes(origin.hostname) || !["before", "after"].includes(phase)) {
  throw new Error("Provide a loopback URL and before or after.");
}
const directory = path.resolve("docs/creative-refinement-evidence", phase);
await mkdir(directory, { recursive: true });
const browser = await chromium.launch();
try {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, recordVideo: { dir: "test-results/creative-refinement" } });
  const page = await context.newPage();
  if (process.env.EVENTRA_CAPTURE_SIMULATED_GPU === "1") {
    // Visual comparison only. This does not measure hardware performance.
    await page.addInitScript(() => {
      if (typeof WebGL2RenderingContext === "undefined") return;
      const original = WebGL2RenderingContext.prototype.getParameter;
      WebGL2RenderingContext.prototype.getParameter = function (parameter) {
        return parameter === 37446 ? "Capture GPU" : original.call(this, parameter);
      };
    });
  }
  const video = page.video();
  await page.goto(origin.href, { waitUntil: "domcontentloaded" });
  await page.locator(".hero h1").waitFor();
  await page.addStyleTag({ content: "nextjs-portal { display: none !important; }" });
  await page.locator(".brand-opening:not([hidden])").waitFor({ timeout: 5000 }).catch(() => {});
  await page.screenshot({ path: path.join(directory, "opening.png") });
  if (await page.getByRole("button", { name: "Skip intro" }).isVisible()) await page.keyboard.press("Escape");
  await page.locator(".brand-opening").waitFor({ state: "hidden" });
  await page.waitForFunction(() => ["ready", "fallback"].includes(document.documentElement.dataset.eventraHeroSceneState ?? ""), undefined, { timeout: 20000 });
  await page.waitForTimeout(300);
  await page.screenshot({ path: path.join(directory, "home.png") });
  await page.evaluate(() => window.scrollTo(0, Math.round(innerHeight * .75)));
  await page.waitForTimeout(500);
  await page.screenshot({ path: path.join(directory, "scroll.png") });
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.goto(new URL("/login", origin).href);
  await page.locator("#password").waitFor();
  await page.addStyleTag({ content: "nextjs-portal { display: none !important; }" });
  await page.screenshot({ path: path.join(directory, "login.png") });
  await context.close();
  if (video) await copyFile(await video.path(), path.join(directory, "home-scroll-login.webm"));
  const mobile = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true });
  const phone = await mobile.newPage();
  await phone.goto(origin.href);
  await phone.addStyleTag({ content: "nextjs-portal { display: none !important; }" });
  await phone.keyboard.press("Escape");
  await phone.screenshot({ path: path.join(directory, "mobile.png") });
  await mobile.close();
} finally {
  await browser.close();
}
