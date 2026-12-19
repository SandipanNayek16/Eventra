import { expect, test } from "@playwright/test";

test("unavailable WebGL keeps the hero usable and probes only once", async ({ page }) => {
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    let probes = 0;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type: string, ...args: unknown[]) {
      if (type === "webgl2" || type === "webgl") {
        document.documentElement.dataset.testProbes = String(++probes);
        return null;
      }
      return Reflect.apply(original, this, [type, ...args]);
    } as typeof original;
  });
  await page.goto("/");
  const skip = page.getByRole("button", { name: "Skip intro" });
  if (await skip.isVisible()) await skip.click();
  await expect(page.locator("html")).toHaveAttribute("data-eventra-hero-scene-state", "fallback");
  await expect(page.locator(".hero-scene canvas")).toHaveCount(0);
  await expect(page.locator(".hero h1")).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("data-test-probes", "1");
});

test("password visibility preserves the entered value", async ({ page }) => {
  await page.goto("/login");
  const password = page.getByLabel("Password", { exact: true });
  await password.fill("example-password");
  await page.getByRole("button", { name: "Show password" }).click();
  await expect(password).toHaveAttribute("type", "text");
  await expect(password).toHaveValue("example-password");
  await page.getByRole("button", { name: "Hide password" }).click();
  await expect(password).toHaveAttribute("type", "password");
});

test("hero falls back on context loss and rebuilds after restoration", async ({ page }) => {
  test.setTimeout(60000);
  await page.addInitScript(() => {
    if (typeof WebGL2RenderingContext === "undefined") return;
    const original = WebGL2RenderingContext.prototype.getParameter;
    WebGL2RenderingContext.prototype.getParameter = function (parameter: number) {
      return parameter === 37446 ? "Simulated GPU" : original.call(this, parameter);
    };
  });
  await page.goto("/");
  const available = await page.evaluate(() => {
    const gl = document.createElement("canvas").getContext("webgl2");
    const loss = gl?.getExtension("WEBGL_lose_context");
    const supported = !!gl?.getExtension("WEBGL_debug_renderer_info") && !!loss;
    loss?.loseContext();
    return supported;
  });
  test.skip(!available, "WebGL debugging extensions are unavailable.");
  await expect(page.locator("html")).toHaveAttribute("data-eventra-hero-scene-state", "ready", { timeout: 20000 });
  await page.locator(".hero-scene canvas").evaluate((canvas: HTMLCanvasElement) => {
    const extension = canvas.getContext("webgl2")?.getExtension("WEBGL_lose_context");
    if (!extension) throw new Error("Missing context loss extension");
    extension.loseContext();
    setTimeout(() => extension.restoreContext(), 1200);
  });
  await expect(page.locator("html")).toHaveAttribute("data-eventra-hero-scene-state", "fallback");
  await expect(page.locator("html")).toHaveAttribute("data-eventra-hero-scene-state", "ready", { timeout: 20000 });
});
