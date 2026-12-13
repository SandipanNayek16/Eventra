import { chromium } from "@playwright/test";
import { mkdir, writeFile } from "node:fs/promises";
import sharp from "sharp";

// Run against a local production build. Preserve the drawing buffer only in
// this offline art pass. No test flags or readback in the shipping renderer.
const browser = await chromium.launch();
try {
  await mkdir("outputs/art", { recursive: true });
  for (const [name, bend] of [["fold", 1.76]]) {
    const page = await browser.newPage({
      viewport: { width: 1440, height: 900 },
    });
    page.on("pageerror", (e) => console.error(e.message));
    page.on("console", (m) => {
      if (m.type() === "error") console.error(m.text().slice(0, 500));
    });
    await page.addInitScript((bend) => {
      sessionStorage.setItem("eventra:opening-seen", "1");
      const context = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (type, opts) {
        return type === "webgl2"
          ? context.call(this, type, { ...opts, preserveDrawingBuffer: true })
          : context.call(this, type, opts);
      };
      const gl = WebGL2RenderingContext.prototype,
        get = gl.getUniformLocation,
        set = gl.uniform1f;
      const overrides = new Map();
      gl.getUniformLocation = function (program, name) {
        const key = get.call(this, program, name);
        if (name === "uBend") overrides.set(key, bend);
        if (name === "uTime") overrides.set(key, 0);
        return key;
      };
      gl.uniform1f = function (key, n) {
        set.call(this, key, overrides.get(key) ?? n);
      };
    }, bend);
    await page.goto("http://127.0.0.1:3271/", {
      waitUntil: "domcontentloaded",
    });
    await page.waitForFunction(
      () => document.documentElement.dataset.eventraHeroSceneState === "ready",
      null,
      { timeout: 15000 },
    );
    const canvas = page.locator(".hero-scene canvas");
    async function capture(label, publish) {
      await page.waitForTimeout(550);
      const src = await canvas.evaluate((c) => c.toDataURL());
      const bytes = Buffer.from(src.split(",")[1], "base64");
      const { channels } = await sharp(bytes).stats();
      if (channels[3].mean < 12) throw new Error("Empty artwork: " + label);
      if (publish)
        await sharp(bytes)
          .resize(publish.startsWith("fold-") ? 480 : 840)
          .webp({ quality: 91 })
          .toFile("public/art/" + publish + ".webp");
      await sharp(bytes)
        .resize(500)
        .flatten({ background: "#101316" })
        .png()
        .toFile("outputs/art/" + name + "-" + label + ".png");
    }
    await capture("front", name === "fold" ? "sculpture" : null);
    await page.screenshot({ path: "outputs/art/" + name + "-hero.png" });
    const box = await canvas.boundingBox();
    await page.mouse.move(box.x + 0.91 * box.width, box.y + 0.18 * box.height);
    await capture("angle");
    await page.mouse.move(1, 1);
    if (name === "fold") {
      for (const t of [0.125, 0.25, 0.375, 0.5, 0.625, 0.75, 0.875, 1]) {
        await page.evaluate(
          (p) => window.scrollTo(0, Math.round(innerHeight * 0.95 * p)),
          t,
        );
        await capture(String(t), t === 1 ? "pass" : "fold-" + t * 8);
      }
    }
    await page.close();
  }
  await writeFile(
    "outputs/art/index.txt",
    "Local WebGL capture at 1440 x 900. Camera and light respond to pointer.",
  );
} finally {
  await browser.close();
}
