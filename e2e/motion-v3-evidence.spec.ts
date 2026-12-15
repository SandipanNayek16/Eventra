import { expect, test } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { copyFile, mkdir } from "node:fs/promises";

test("capture V3 motion and responsive workspace evidence", async ({ browser }) => {
  test.skip(process.env.EVENTRA_CAPTURE_V3 !== "1", "Opt-in visual evidence capture.");
  test.setTimeout(240_000);
  const directory = "docs/motion-v3-evidence/after";
  await mkdir(directory, { recursive: true });
  const context = await browser.newContext({
    baseURL: "http://127.0.0.1:3100",
    viewport: { width: 1440, height: 900 },
    recordVideo: { dir: "test-results/motion-v3-recordings", size: { width: 1440, height: 900 } },
  });
  const page = await context.newPage();
  const video = page.video();
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await expect(page.locator(".brand-opening")).toBeVisible();
  await page.screenshot({ path: directory + "/opening.png", caret: "initial" });
  await page.keyboard.press("Escape");
  await expect(page.locator(".brand-opening")).toHaveCount(0);
  await page.screenshot({ path: directory + "/home.png", caret: "initial" });
  await page.goto("/login");
  await page.screenshot({ path: directory + "/login.png", caret: "initial" });
  await page.goto("/signup");
  await page.screenshot({ path: directory + "/signup.png", animations: "disabled", style: "nextjs-portal { display:none!important; }" });
  const response = await page.request.post("/api/auth/register", {
    data: {
      name: "V3 visual studio",
      email: `visual-${randomUUID()}@example.test`,
      phone: "+1 415 555 0100",
      password: "eventra-visual-test-2026",
    },
  });
  expect(response.status()).toBe(201);
  const created = await page.request.post("/api/events", { data: {
    name: "Creative Assembly", description: "Isolated visual evidence fixture.",
    category: "Community", venue: "North Hall", mode: "In person",
    organizerName: "V3 visual studio", organizerEmail: "visual@example.test", organizerPhone: "",
    startsAt: new Date(Date.now() + 2 * 86400000).toISOString(),
    endsAt: new Date(Date.now() + 2 * 86400000 + 3600000).toISOString(),
    timeZone: "Asia/Kolkata", capacity: 20, themeColor: "#b8fc68",
    pageConfig: { headline: "Creative Assembly", highlights: [], sections: ["About the event"],
      content: { "About the event": "A gathering for creative people." } },
    formConfig: [
      { id: "full-name", label: "Full name", type: "text", required: true, options: [], identityRole: "name" },
      { id: "email", label: "Email", type: "email", required: true, options: [], identityRole: "email" },
    ],
    tickets: [{ name: "General", capacity: 20 }],
  } });
  expect(created.status()).toBe(201);
  const { event } = await created.json();
  expect((await page.request.post(`/api/events/${event.id}/publish`, { data: { published: true } })).status()).toBe(200);
  const owned = (await (await page.request.get(`/api/events/${event.id}`)).json()).event;
  const registration = await page.request.post(`/api/public/events/${event.slug}/register`, {
    headers: { "Idempotency-Key": randomUUID() },
    data: { ticketId: owned.tickets[0].id, answers: { "full-name": "Alex Morgan", email: "guest@example.test" } },
  });
  expect(registration.status()).toBe(201);
  const { registration: ticket } = await registration.json();
  for (const route of ["dashboard", "calendar", "templates"]) {
    await page.goto("/" + route);
    await expect(page.locator(".ws-shell")).toBeVisible();
    await expect(page.getByRole("heading", { name: {
      dashboard: "Make it a moment.", calendar: "Your next moments.", templates: "A stage for every story.",
    }[route]! })).toBeVisible();
    await page.addStyleTag({ content: "nextjs-portal { display: none !important; }" });
    await page.screenshot({ path: `${directory}/${route}.png`, fullPage: true, caret: "initial" });
    if (route === "dashboard") {
      await page.locator(".dash-welcome").hover();
      await page.getByRole("button", { name: "7D" }).click();
      await expect(page.getByText("Loading registration history…")).not.toBeVisible();
    }
  }
  const workflowRoutes = [
    ["events", "/events", "My events."],
    ["builder", `/events/${event.id}`, "Shape your event."],
    ["event-analytics", `/events/${event.id}/analytics`, event.name],
    ["participants", `/events/${event.id}/participants`, "People coming along."],
    ["settings", "/organization/settings", "Organization settings."],
    ["appearance", "/appearance", "Set the atmosphere."],
    ["public-event", `/event/${event.slug}`, event.name],
    ["confirmation", `/confirmation/${ticket.confirmationToken}`, "Your place is confirmed."],
  ];
  for (const [label, path, heading] of workflowRoutes) {
    await page.goto(path);
    await expect(page.locator("main").first()).toBeVisible();
    await expect(page.getByRole("heading", { name: heading, exact: true }).first()).toBeVisible();
    await page.screenshot({ path: `${directory}/${label}.png`, fullPage: true,
      animations: "disabled", style: "nextjs-portal { display:none!important; }" });
  }
  await context.close();
  if (video) await copyFile(await video.path(), directory + "/home-workspace.webm");
  const mobile = await browser.newContext({
    baseURL: "http://127.0.0.1:3100", viewport: { width: 390, height: 844 }, isMobile: true,
  });
  const phone = await mobile.newPage();
  await phone.goto("/");
  await phone.keyboard.press("Escape");
  await phone.screenshot({ path: directory + "/mobile-home.png", caret: "initial" });
  await mobile.close();
});
