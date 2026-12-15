import { expect, request, test, type Page } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { mkdir } from "node:fs/promises";
import sharp from "sharp";

test("workspace data, tenant boundaries, persistent shell and responsive interactions", async ({
  page,
  browser,
}) => {
  test.setTimeout(360000);
  const suffix = randomUUID().slice(0, 8);
  const email = `workspace-${suffix}@example.test`;
  const signup = await page.request.post("/api/auth/register", {
    data: {
      name: "Atelier North",
      email,
      phone: "+1 415 555 0100",
      password: "workspace-test-password-2026",
    },
  });
  expect(signup.status()).toBe(201);
  await page.goto("/dashboard");
  await expect(
    page.getByRole("heading", { name: "Make it a moment." }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Your stage is waiting." }),
  ).toBeVisible();
  await expect(
    page.getByText("Loading registration history…"),
  ).not.toBeVisible();
  await mkdir("outputs/workspace-review", { recursive: true });
  await page.screenshot({
    path: "outputs/workspace-review/empty-desktop.png",
    fullPage: true,
  });
  const payload = (name: string, days: number) => ({
    name,
    description: "Workspace regression fixture",
    category: "Community",
    venue: "North Hall",
    mode: "In person",
    organizerName: "Atelier North",
    organizerEmail: email,
    organizerPhone: "",
    startsAt: new Date(Date.now() + days * 86400000).toISOString(),
    endsAt: new Date(Date.now() + days * 86400000 + 3600000).toISOString(),
    timeZone: "Asia/Kolkata",
    capacity: 5,
    themeColor: "#b8fc68",
    pageConfig: {
      headline: name,
      highlights: [],
      sections: ["About the event"],
      content: { "About the event": "A real fixture." },
    },
    formConfig: [
      {
        id: "full-name",
        label: "Full name",
        type: "text",
        required: true,
        options: [],
        identityRole: "name",
      },
      {
        id: "email",
        label: "Email",
        type: "email",
        required: true,
        options: [],
        identityRole: "email",
      },
    ],
    tickets: [{ name: "General", capacity: 5 }],
  });
  for (let index = 0; index < 9; index++) {
    const created = await page.request.post("/api/events", {
      data: payload(`Historical ${index} ${suffix}`, -20 + index),
    });
    expect(created.status()).toBe(201);
  }
  const created = await page.request.post("/api/events", {
    data: payload(`Future Gathering ${suffix}`, 2),
  });
  expect(created.status()).toBe(201);
  const event = (await created.json()).event;
  expect(
    (
      await page.request.post(`/api/events/${event.id}/publish`, {
        data: { published: true },
      })
    ).status(),
  ).toBe(200);
  const editable = (
    await (await page.request.get(`/api/events/${event.id}`)).json()
  ).event;
  const registered = await page.request.post(
    `/api/public/events/${event.slug}/register`,
    {
      headers: { "Idempotency-Key": randomUUID() },
      data: {
        ticketId: editable.tickets[0].id,
        answers: {
          "full-name": "Workspace Attendee",
          email: `guest-${suffix}@example.test`,
        },
      },
    },
  );
  expect(registered.status()).toBe(201);
  const dashboard = await (await page.request.get("/api/dashboard")).json();
  expect(dashboard.upcoming.map((item: { id: string }) => item.id)).toContain(
    event.id,
  );
  expect(dashboard.metrics.totalEvents).toBe(10);
  expect(dashboard.metrics.publishedEvents).toBe(1);
  expect(dashboard.metrics.activeEvents).toBe(0);
  expect(dashboard.metrics.registrations).toBe(1);
  expect(dashboard.recent[0]).not.toHaveProperty("confirmationToken");
  const draftChange = await page.request.patch(`/api/events/${event.id}`, {
    data: { ...payload(`Unpublished edit ${suffix}`, -5), expectedRevision: editable.revision,
      tickets: editable.tickets.map(({ id, name, capacity }: { id: string; name: string; capacity: number }) => ({ id, name, capacity })) },
  });
  expect(draftChange.status()).toBe(200);
  const publishedSearch = await (await page.request.get(`/api/workspace/events?q=${encodeURIComponent(`future gathering ${suffix}`.toUpperCase())}&status=upcoming`)).json();
  expect(publishedSearch.events.map((item: { id: string }) => item.id)).toContain(event.id);
  const draftSearch = await (await page.request.get(`/api/workspace/events?q=${encodeURIComponent(`Unpublished edit ${suffix}`)}`)).json();
  expect(draftSearch.events).toHaveLength(0);
  const liveResponse = await page.request.post("/api/events", {
    data: payload(`Live Gathering ${suffix}`, -0.01),
  });
  const live = (await liveResponse.json()).event;
  expect(
    (
      await page.request.post(`/api/events/${live.id}/publish`, {
        data: { published: true },
      })
    ).status(),
  ).toBe(200);
  const withLive = await (await page.request.get("/api/dashboard")).json();
  expect(withLive.metrics.activeEvents).toBe(1);
  expect(withLive.metrics.publishedEvents).toBe(2);
  expect(withLive.upcoming.map((item: { id: string }) => item.id)).toContain(
    live.id,
  );
  expect(
    (
      await page.request.post(`/api/events/${live.id}/publish`, {
        data: { cancelled: true },
      })
    ).status(),
  ).toBe(200);
  const cancelled = await (await page.request.get("/api/dashboard")).json();
  expect(cancelled.metrics.activeEvents).toBe(0);
  expect(cancelled.metrics.publishedEvents).toBe(1);
  expect(
    cancelled.upcoming.map((item: { id: string }) => item.id),
  ).not.toContain(live.id);
  const futureCompleted = await (
    await page.request.get(
      `/api/workspace/events?status=completed&from=${new Date(Date.now() + 86400000).toISOString()}`,
    )
  ).json();
  expect(futureCompleted.events).toHaveLength(0);
  const trend = await (
    await page.request.get("/api/workspace/analytics?days=7")
  ).json();
  expect(trend.total).toBe(1);
  expect(
    trend.trend.reduce(
      (sum: number, row: { count: number }) => sum + row.count,
      0,
    ),
  ).toBe(1);
  expect(
    (
      await page.request.get(
        "/api/workspace/analytics?days=custom&from=2026-12-15&to=2026-12-14",
      )
    ).status(),
  ).toBe(400);
  expect(
    (await page.request.get("/api/workspace/events?status=bogus")).status(),
  ).toBe(400);
  const other = await request.newContext({ baseURL: "http://127.0.0.1:3100" });
  expect((await other.get("/api/workspace/attendees")).status()).toBe(401);
  expect(
    (
      await other.post("/api/auth/register", {
        data: {
          name: "Other Workspace",
          email: `other-${suffix}@example.test`,
          phone: "+1 415 555 0101",
          password: "workspace-test-password-2026",
        },
      })
    ).status(),
  ).toBe(201);
  expect(
    (await (await other.get("/api/workspace/analytics")).json()).total,
  ).toBe(0);
  expect(
    (await (await other.get("/api/workspace/attendees")).json()).attendees,
  ).toHaveLength(0);
  expect(
    (await (await other.get(`/api/workspace/events?q=${suffix}`)).json())
      .events,
  ).toHaveLength(0);
  await other.dispose();

  await page.reload();
  await expect(
    page.getByText(`Future Gathering ${suffix}`).first(),
  ).toBeVisible();
  await page.evaluate(() => {
    document
      .querySelector(".ws-sidebar")
      ?.setAttribute("data-persistence-test", "mounted");
  });
  await page.getByRole("button", { name: "Collapse sidebar" }).click();
  await page.locator('.ws-sidebar a[href="/events"]').click();
  await expect(page.getByRole("heading", { name: "My events." })).toBeVisible();
  await expect(page.locator(".ws-sidebar")).toHaveAttribute(
    "data-persistence-test",
    "mounted",
  );
  await expect(page.locator(".ws-shell")).toHaveClass(/ws-collapsed/);
  await page.getByRole("button", { name: "Expand sidebar" }).click();
  await page
    .getByLabel("Event status", { exact: true })
    .selectOption("published");
  await expect(page.locator(".ws-event-card")).toHaveCount(1);
  await page.keyboard.press("Control+k");
  await expect(page.locator(".ws-palette")).toBeVisible();
  await page.getByPlaceholder("Search events or pages…").fill(suffix);
  await expect(
    page
      .locator(".ws-palette")
      .getByText(`Future Gathering ${suffix}`, { exact: true }),
  ).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator(".ws-palette")).not.toBeVisible();
  await page.goto("/appearance");
  await page.getByRole("button", { name: "light", exact: true }).click();
  await expect(page.locator(".ws-shell")).toHaveAttribute(
    "data-theme",
    "light",
  );
  await page.reload();
  await expect(page.locator(".ws-shell")).toHaveAttribute(
    "data-theme",
    "light",
  );
  await page.goto("/dashboard");
  await expect(
    page.getByRole("heading", { name: "Make it a moment." }),
  ).toBeVisible();
  await expect(
    page.getByText("Loading registration history…"),
  ).not.toBeVisible();
  await page.screenshot({
    path: "outputs/workspace-review/light-desktop.png",
    fullPage: true,
  });
  await page.goto("/appearance");
  await page.getByRole("button", { name: "dark", exact: true }).click();
  await page.getByRole("button", { name: "reduced", exact: true }).click();
  await expect(page.locator(".ws-shell")).toHaveAttribute(
    "data-motion",
    "reduced",
  );
  await page.goto("/attendees");
  await page.getByRole("button", { name: "View details" }).click();
  await expect(page.locator(".ws-attendee-drawer")).toBeVisible();
  await expect(
    page
      .locator(".ws-attendee-drawer")
      .getByRole("heading", { name: "Workspace Attendee" }),
  ).toBeVisible();
  await page.keyboard.press("Escape");
  await page.goto("/organization/settings");
  await page
    .getByLabel("Organization name", { exact: true })
    .fill("Atelier Updated");
  await expect(
    page.getByText("Unsaved changes", { exact: true }),
  ).toBeVisible();
  await expect(page.locator(".ws-organizer-preview h2")).toHaveText(
    "Atelier Updated",
  );
  await page.getByRole("button", { name: "Discard changes" }).click();
  await expect(
    page.getByLabel("Organization name", { exact: true }),
  ).toHaveValue("Atelier North");
  const logo = await sharp({
    create: { width: 48, height: 48, channels: 3, background: "#c4ff70" },
  })
    .png()
    .toBuffer();
  await page
    .getByLabel("Upload organization logo")
    .setInputFiles({ name: "logo.png", mimeType: "image/png", buffer: logo });
  await expect(
    page.getByText(
      "Logo uploaded. Save your organization profile to apply it.",
    ),
  ).toBeVisible();
  await page
    .getByLabel("About your organization")
    .fill("A community for thoughtful gatherings.");
  await page.getByRole("button", { name: "Save organization profile" }).click();
  await expect(page.getByText("Organization profile saved.")).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Save organization profile" }),
  ).toBeEnabled();
  await page.evaluate(() => window.scrollTo(0, 0));
  const profile = (
    await (await page.request.get("/api/organization/profile")).json()
  ).organization;
  expect(
    (
      await page.request.patch("/api/organization/profile", {
        data: { ...profile, email: `changed-${suffix}@example.test` },
      })
    ).status(),
  ).toBe(403);
  await page.screenshot({
    path: "outputs/workspace-review/settings-desktop.png",
    fullPage: true,
  });
  for (const width of [320, 390, 768, 1440, 2560]) {
    await page.setViewportSize({ width, height: width > 1000 ? 900 : 844 });
    for (const route of [
      "/dashboard",
      "/events",
      "/calendar",
      "/analytics",
      "/organization/settings",
      "/templates",
      "/attendees",
      "/appearance",
      `/events/${event.id}/participants`,
      `/events/${event.id}/analytics`,
    ]) {
      await page.goto(route);
      await expect(page.locator(".ws-shell")).toBeVisible();
      await expect(page.locator("main h1").first()).toBeVisible();
      await expect(page.locator('[aria-busy="true"]')).toHaveCount(0);
      await expect(
        page.getByText(
          /Loading (registration history|events|calendar|attendees)…/,
        ),
      ).toHaveCount(0);
      await page.evaluate(() => window.scrollTo(0, 0));
      await expect
        .poll(() =>
          page.evaluate(
            () => document.documentElement.scrollWidth - innerWidth,
          ),
        )
        .toBeLessThanOrEqual(1);
      if (width === 390 || width === 1440)
        await page.screenshot({
          path: `outputs/workspace-review/${route.replaceAll("/", "-").slice(1)}-${width}.png`,
          fullPage: true,
          style: "nextjs-portal { visibility:hidden!important }",
        });
    }
    if (width === 390) {
      await page.getByRole("button", { name: "Open workspace menu" }).click();
      await expect(page.locator(".ws-mobile-dialog")).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(page.locator(".ws-mobile-dialog")).not.toBeVisible();
    }
  }
  await page.setViewportSize({ width: 1440, height: 900 });
  for (const template of [
    "obsidian",
    "pulse",
    "editorial",
    "poster",
    "minimal",
  ]) {
    await page.goto(`/templates/${template}`);
    await expect(
      page.locator(`[data-landing-template="${template}"]`),
    ).toBeVisible();
    await page.screenshot({
      path: `outputs/workspace-review/template-${template}.png`,
      fullPage: true,
      style: "nextjs-portal { visibility:hidden!important }",
    });
  }
  await page.goto("/appearance");
  await page.getByRole("button", { name: "full", exact: true }).click();
  const storageState = await page.context().storageState();
  const record = async (
    name: string,
    route: string,
    action: (recording: Page) => Promise<void>,
  ) => {
    const context = await browser.newContext({
      storageState,
      baseURL: "http://127.0.0.1:3100",
      viewport: { width: 1440, height: 900 },
      recordVideo: {
        dir: "outputs/workspace-review/raw-video",
        size: { width: 1440, height: 900 },
      },
    });
    const recording = await context.newPage();
    await recording.goto(route);
    await expect(recording.locator("main h1").first()).toBeVisible();
    await recording.addStyleTag({
      content: "nextjs-portal { visibility:hidden!important }",
    });
    await recording.waitForTimeout(600);
    await action(recording);
    await recording.waitForTimeout(900);
    await context.close();
    await recording
      .video()!
      .saveAs(`outputs/workspace-review/recordings/${name}.webm`);
  };
  await record("01-sidebar", "/dashboard", async (p) => {
    await p.getByRole("button", { name: "Collapse sidebar" }).click();
    await p.waitForTimeout(400);
    await p.getByRole("button", { name: "Expand sidebar" }).click();
    await p.locator('.ws-sidebar a[href="/events"]').click();
  });
  await record("02-dashboard-entrance", "/events", async (p) => {
    await p.locator('.ws-sidebar nav a[href="/dashboard"]').click();
    await expect(
      p.getByRole("heading", { name: "Make it a moment." }),
    ).toBeVisible();
  });
  await record("03-chart", "/dashboard", async (p) => {
    await p.getByRole("button", { name: "7D", exact: true }).click();
    await p.locator(".dash-chart").scrollIntoViewIfNeeded();
    await p.locator(".dash-chart summary").click();
  });
  await record("04-command-palette", "/dashboard", async (p) => {
    await p.keyboard.press("Control+k");
    await p.getByPlaceholder("Search events or pages…").fill("Future");
    await expect(
      p
        .locator(".ws-palette")
        .getByText(`Future Gathering ${suffix}`, { exact: true }),
    ).toBeVisible();
    await p.keyboard.press("ArrowDown");
  });
  await record("05-event-cards", "/events", async (p) => {
    await p
      .getByLabel("Event status", { exact: true })
      .selectOption("published");
    await expect(p.locator(".ws-event-card")).toHaveCount(1);
    await p.locator(".ws-event-card").hover();
    await p.getByRole("button", { name: "List view" }).click();
  });
  await record("06-calendar", "/calendar", async (p) => {
    await p.getByRole("button", { name: "Next month" }).click();
    await p.getByRole("button", { name: "Previous month" }).click();
  });
  await record("07-settings-save", "/organization/settings", async (p) => {
    await p
      .getByLabel("About your organization")
      .fill("Gathering creative people, one moment at a time.");
    await p.getByRole("button", { name: "Save organization profile" }).click();
    await expect(p.getByText("Organization profile saved.")).toBeVisible();
  });
  await record("08-theme-switch", "/appearance", async (p) => {
    await p.getByRole("button", { name: "light", exact: true }).click();
    await p.waitForTimeout(700);
    await p.getByRole("button", { name: "dark", exact: true }).click();
  });
  await record("09-builder", `/events/${event.id}`, async (p) => {
    await p.getByRole("button", { name: "Expand workspace" }).click();
    await p.locator(".event-builder").scrollIntoViewIfNeeded();
    await p.getByRole("tab", { name: /Registration form/ }).click();
  });
  const anonymous = await browser.newContext();
  const anonymousPage = await anonymous.newPage();
  await anonymousPage.goto("http://127.0.0.1:3100/calendar");
  await expect(anonymousPage).toHaveURL(/\/login$/);
  await anonymous.close();
});
