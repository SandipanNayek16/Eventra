import { test, expect } from "@playwright/test";

test("opening is bounded with missing photos, delayed fonts and no graphics context", async ({
  page,
}) => {
  await page.route("**/art/concert*.webp", (route) => route.abort());
  await page.route("**/*.woff2", async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 3000));
    await route.abort().catch(() => {});
  });
  await page.addInitScript(() => {
    const get = HTMLCanvasElement.prototype.getContext;
    Object.defineProperty(HTMLCanvasElement.prototype, "getContext", {
      value: function (type: string, ...args: unknown[]) {
        if (type === "webgl2") return null;
        return Reflect.apply(get, this, [type, ...args]);
      },
    });
  });
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await expect(page.locator(".brand-opening")).toBeVisible({ timeout: 15000 });
  await expect(page.locator(".brand-opening")).toHaveCount(0, {
    timeout: 2300,
  });
  await expect(page.locator("html")).toHaveAttribute(
    "data-eventra-hero-scene-state",
    "fallback",
    { timeout: 15000 },
  );
  await expect(page.locator(".hero-object-fallback")).toBeVisible();
  await expect(page.locator(".nav-signin")).toBeVisible();
});

test("stable type and transparent reveal on small and large screens, skip and repeat", async ({
  page,
}) => {
  for (const width of [320, 390, 768, 1440, 2560]) {
    await page.setViewportSize({ width, height: 840 });
    await page.goto("/", { waitUntil: "domcontentloaded" });
    const root = page.locator(".brand-opening");
    await expect(root).toBeVisible();
    const fit = await root.evaluate(async (el) => {
      const glyph = el.querySelector(".opening-letter");
      const word = el.querySelector(".opening-word")!;
      await new Promise((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(resolve)),
      );
      const rect = word.getBoundingClientRect();
      return (
        glyph === el.querySelector(".opening-letter") &&
        rect.left >= 0 &&
        rect.right <= innerWidth &&
        getComputedStyle(el).backgroundColor === "rgba(0, 0, 0, 0)"
      );
    });
    expect(fit).toBe(true);
    await page.keyboard.press("Escape");
    await expect(root).toHaveCount(0);
    await page.reload({ waitUntil: "domcontentloaded" });
    await expect(page.locator("html")).toHaveAttribute(
      "data-opening-done",
      "true",
    );
    await expect(root).toHaveCount(0);
    await page.evaluate(() =>
      sessionStorage.removeItem("eventra:opening-seen"),
    );
  }
});

test("coordinator commits once after exit and clears on back, forward and interruption", async ({
  page,
}) => {
  await page.addInitScript(() =>
    sessionStorage.setItem("eventra:opening-seen", "1"),
  );
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute(
    "data-opening-done",
    "true",
  );
  const curtains = page.locator(".route-curtain");
  await page.evaluate(() => {
    const layer = document.querySelector(".route-curtain")!;
    const link = document.querySelector<HTMLAnchorElement>(".nav-signin")!;
    const original = link.href;
    // Supersede each exit synchronously, before any history change can commit.
    for (const [path, kind, count] of [
      ["/event/test", "pixel", 48],
      ["/motion-lab", "panels", 5],
    ] as const) {
      link.href = path;
      link.click();
      const active = layer.querySelector(".route-" + kind);
      if (
        !active ||
        active.childElementCount !== count ||
        layer.childElementCount !== 1
      )
        throw Error("Unexpected " + kind + " surface");
      if (getComputedStyle(active).backgroundColor !== "rgba(0, 0, 0, 0)")
        throw Error("Opaque " + kind + " backing");
    }
    link.href = original;
    link.click();
    if (
      !location.pathname.endsWith("/") ||
      layer.childElementCount !== 1 ||
      layer.querySelector(".route-liquid") === null ||
      layer.getAttribute("data-phase") !== "exiting"
    )
      throw Error("Missing outgoing phase");
    document
      .querySelector<HTMLAnchorElement>('.nav-actions a[href="/signup"]')!
      .click();
    if (layer.childElementCount !== 1) throw Error("Multiple active surfaces");
  });
  await expect(page).toHaveURL(/\/signup$/);
  await expect(curtains.locator(".route-layer")).toHaveCount(0);
  await page.goBack();
  await expect(page.locator(".nav-signin")).toBeVisible();
  await page.goForward();
  await expect(page).toHaveURL(/\/signup$/);
  await expect(curtains.locator(".route-layer")).toHaveCount(0);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.getByRole("link", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/login$/);
  await expect(curtains.locator(".route-layer")).toHaveCount(0);
});

test("WebGL required — first frame, visible pixels, reverse scroll, interaction and context loss", async ({
  page,
}) => {
  test.setTimeout(60000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.addInitScript(() => {
    sessionStorage.setItem("eventra:opening-seen", "1");
    if (typeof WebGL2RenderingContext !== "undefined") {
      const parameter = WebGL2RenderingContext.prototype.getParameter;
      WebGL2RenderingContext.prototype.getParameter = function (name: number) {
        return name === 37446 ? "Test GPU" : parameter.call(this, name);
      };
    }
    const original = HTMLCanvasElement.prototype.getContext;
    Object.defineProperty(HTMLCanvasElement.prototype, "getContext", {
      value: function (type: string, options?: object) {
        return Reflect.apply(original, this, [
          type,
          type === "webgl2"
            ? { ...options, preserveDrawingBuffer: true }
            : options,
        ]);
      },
    });
  });
  await page.goto("/");
  const scene = page.locator(".hero-scene-canvas"),
    canvas = scene.locator("canvas");
  await expect(page.locator(".hero-scene")).toHaveAttribute(
    "data-scene-ready",
    "true",
    { timeout: 25000 },
  );
  await expect(canvas).toBeVisible();
  await expect(scene).toHaveAttribute(
    "data-quality",
    /ultra|high|balanced|lite/,
  );
  for (const fraction of [0, 0.24, 0.5, 0.75, 1, 0.5, 0]) {
    await page.evaluate(
      (p) =>
        scrollTo({
          top: Math.round(innerHeight * 0.95 * p),
          behavior: "instant",
        }),
      fraction,
    );
    await expect
      .poll(async () =>
        Math.abs(
          Number(await scene.getAttribute("data-portal-morph")) - fraction,
        ),
      )
      .toBeLessThan(0.02);
    expect(
      await canvas.evaluate((node) => {
        const mini = document.createElement("canvas");
        mini.width = mini.height = 64;
        const ctx = mini.getContext("2d")!;
        ctx.drawImage(node as HTMLCanvasElement, 0, 0, 64, 64);
        return ctx
          .getImageData(0, 0, 64, 64)
          .data.filter((a, i) => i % 4 === 3 && a > 160).length;
      }),
    ).toBeGreaterThan(400);
  }
  await canvas.hover();
  await expect
    .poll(async () => Number(await scene.getAttribute("data-distortion")))
    .toBeGreaterThan(0.4);
  await page.mouse.move(20, 90);
  await expect
    .poll(async () => Number(await scene.getAttribute("data-distortion")))
    .toBeLessThan(0.01);
  const button = page.locator(".hero-cta [data-magnetic]");
  const bounds = await button.boundingBox();
  await button.hover({ position: { x: 18, y: 20 } });
  await expect.poll(() => button.boundingBox()).toEqual(bounds);
  await canvas.evaluate((c) =>
    (c as HTMLCanvasElement)
      .getContext("webgl2")!
      .getExtension("WEBGL_lose_context")!
      .loseContext(),
  );
  await expect(page.locator(".hero-scene")).toHaveAttribute("data-scene-ready", "false");
  await expect(page.locator(".hero-object-fallback")).toBeVisible();
});

test("shader failure never replaces the poster", async ({ page }) => {
  await page.addInitScript(() => {
    sessionStorage.setItem("eventra:opening-seen", "1");
    const gl = WebGL2RenderingContext.prototype,
      source = gl.shaderSource;
    const parameter = gl.getParameter;
    gl.getParameter = function (name: number) {
      return name === 37446 ? "Test GPU" : parameter.call(this, name);
    };
    gl.shaderSource = function (shader, code) {
      source.call(
        this,
        shader,
        code.includes("uBend") ? "invalid shader" : code,
      );
    };
  });
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute(
    "data-eventra-hero-scene-state",
    "fallback",
    { timeout: 20000 },
  );
  expect(
    await page.evaluate(
      () => performance.getEntriesByName("eventra:webgl:start").length,
    ),
  ).toBeGreaterThan(0);
  await expect(page.locator(".hero-scene canvas")).toHaveCount(0);
});

test("failed sign-in returns control to the form", async ({ page }) => {
  await page.route("**/api/auth/login", (route) => route.abort());
  await page.goto("/login");
  await page.getByLabel("Work email").fill("offline@example.test");
  await page.getByLabel("Password", { exact: true }).fill("test-only-password");
  const submit = page.getByRole("button", { name: "Sign in to Eventra" });
  await submit.click();
  await expect(page.locator("form").getByRole("alert")).toContainText(
    "Check your connection",
  );
  await expect(submit).toBeEnabled();
  await expect(page.locator(".route-layer")).toHaveCount(0);
});

test("early scroll uses the current pose and graphics preferences persist", async ({
  page,
}) => {
  await page.addInitScript(() => {
    if (typeof WebGL2RenderingContext === "undefined") return;
    const parameter = WebGL2RenderingContext.prototype.getParameter;
    WebGL2RenderingContext.prototype.getParameter = function (name: number) {
      return name === 37446 ? "Test GPU" : parameter.call(this, name);
    };
  });
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await page.locator(".brand-opening:not([hidden])").waitFor();
  await page.evaluate(() => window.scrollTo(0, 380));
  await expect(page.locator(".fold-stage").nth(3)).toHaveCSS("opacity", "1");
  const canvas = page.locator(".hero-scene-canvas");
  await expect(canvas).toHaveAttribute("data-portal-morph", "0.500", {
    timeout: 20000,
  });
  await expect(canvas).toHaveAttribute("data-quality", "balanced");
  const control = page.getByRole("combobox", { name: "Graphics quality" });
  await control.selectOption("lite");
  await expect(canvas).toHaveAttribute("data-quality", "lite");
  await page.reload();
  await expect(control).toHaveValue("lite");
  await expect(canvas).toHaveAttribute("data-quality", "lite", {
    timeout: 20000,
  });
  await control.selectOption("reduced");
  await expect(canvas).toHaveCount(0);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await control.selectOption("ultra");
  await expect(canvas).toHaveCount(0);
});
