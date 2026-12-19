import { expect, test, type Page } from "@playwright/test";
import { randomUUID } from "node:crypto";

async function signUp(page: Page, withCapacity = true) {
  const response = await page.request.post("/api/auth/register", {
    data: {
      name: "Motion test studio",
      email: `motion-${randomUUID()}@example.test`,
      phone: "+1 415 555 0100",
      password: "motion-test-password-2026",
    },
  });
  expect(response.status()).toBe(201);
  if (!withCapacity) return;
  const event = await page.request.post("/api/events", { data: {
    name: "Capacity example", description: "Isolated capacity fixture.",
    category: "Community", venue: "Test hall", mode: "In person",
    organizerName: "Motion test studio", organizerEmail: "host@example.test", organizerPhone: "+1 415 555 0100",
    startsAt: new Date(Date.now() + 86400000).toISOString(),
    endsAt: new Date(Date.now() + 90000000).toISOString(), timeZone: "UTC", capacity: 4,
    pageConfig: { headline: "Capacity example", highlights: [], sections: ["About the event"], content: { "About the event": "Fixture" } },
    formConfig: [
      { id: "name", label: "Name", type: "text", required: true, options: [], identityRole: "name" },
      { id: "email", label: "Email", type: "email", required: true, options: [], identityRole: "email" },
    ], tickets: [{ name: "General", capacity: 4 }],
  } });
  expect(event.status()).toBe(201);
}

test("unconfigured capacity has an explanatory empty state", async ({ page }) => {
  await signUp(page, false);
  await page.goto("/dashboard");
  await expect(page.getByRole("heading", { name: "Capacity not configured" })).toBeVisible();
  await expect(page.getByRole("meter", { name: "Organization capacity used" })).toHaveCount(0);
});

test("workspace motion and graphics preferences update mounted effects", async ({ page }) => {
  await signUp(page);
  await page.goto("/appearance");
  await page.getByRole("button", { name: "reduced", exact: true }).click();
  await page.getByRole("link", { name: "Eventra overview" }).click();
  await expect(page.getByRole("meter", { name: "Organization capacity used" })).toBeVisible();
  await expect(page.locator(".ws-shell")).toHaveAttribute("data-motion", "reduced");
  await expect(page.locator(".ws-capacity-liquid")).toBeVisible();
  await expect(page.locator(".capacity-gauge canvas")).toHaveCount(0);
  await page.evaluate(() => {
    window.dispatchEvent(new CustomEvent("eventra-workspace-preference", { detail: { motion: "subtle" } }));
  });
  await expect(page.locator(".ws-shell")).toHaveAttribute("data-motion", "subtle");
  await expect(page.locator(".ws-capacity-liquid")).toBeVisible();
  await page.evaluate(() => {
    document.documentElement.dataset.graphics = "lite";
    window.dispatchEvent(new Event("eventra:graphics"));
    window.dispatchEvent(new CustomEvent("eventra-workspace-preference", { detail: { motion: "full" } }));
  });
  await expect(page.locator(".ws-shell")).toHaveAttribute("data-motion", "full");
  await expect(page.locator(".ws-capacity-liquid")).toBeVisible();
  await expect(page.locator(".capacity-gauge canvas")).toHaveCount(0);
});

test("unavailable WebGL preserves authentication, gauge and mobile template actions", async ({ page }) => {
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, ...args: Parameters<typeof original>) {
      if (["webgl2", "webgl", "experimental-webgl"].includes(String(args[0]))) return null;
      return Reflect.apply(original, this, args);
    } as typeof original;
  });
  await page.goto("/login");
  await expect(page.getByLabel("Work email")).toBeVisible();
  await expect(page.locator(".auth-atmosphere")).toHaveCount(0);
  await signUp(page);
  await page.goto("/dashboard");
  await expect(page.locator(".ws-capacity-liquid")).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/templates");
  await page.getByRole("button", { name: "Scroll stack" }).click();
  await expect(page.locator(".template-scroll-stack .ws-template")).toHaveCount(5);
  for (const name of ["Obsidian", "Pulse", "Editorial", "Poster", "Minimal"]) {
    const card = page.locator(".ws-template").filter({ has: page.getByRole("heading", { name, exact: true }) });
    await card.getByRole("link", { name: `Use ${name}` }).scrollIntoViewIfNeeded();
    await expect(card.getByRole("link", { name: "Preview template" })).toHaveAttribute("href", /\/templates\//);
    await expect(card.getByRole("link", { name: `Use ${name}` })).toHaveAttribute("href", /\/events\/new\?template=/);
  }
  await page.getByRole("button", { name: "Grid", exact: true }).click();
  await expect(page.locator(".ws-event-grid .ws-template")).toHaveCount(5);
});

test("hardware gauge restores a visible fallback after context loss", async ({ page }) => {
  await signUp(page);
  await page.goto("/dashboard");
  const canvas = page.locator(".capacity-gauge canvas");
  await page.waitForTimeout(2000);
  test.skip(await canvas.count() === 0, "No hardware WebGL gauge was initialized in this browser.");
  const hardware = await canvas.evaluate((element: HTMLCanvasElement) => {
    const gl = element.getContext("webgl2");
    const debug = gl?.getExtension("WEBGL_debug_renderer_info");
    const name = debug && gl?.getParameter(debug.UNMASKED_RENDERER_WEBGL);
    return typeof name === "string" && !/swiftshader|llvmpipe|software/i.test(name);
  });
  test.skip(!hardware, "Hardware renderer could not be confirmed.");
  await canvas.evaluate((element: HTMLCanvasElement) => {
    element.getContext("webgl2")?.getExtension("WEBGL_lose_context")?.loseContext();
  });
  await expect(page.locator(".ws-capacity-liquid")).toBeVisible();
  await page.goto("/templates");
  await expect(page.locator(".capacity-gauge canvas")).toHaveCount(0);
});
