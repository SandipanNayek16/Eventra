import { expect, test } from "@playwright/test";
import { DatabaseSync } from "node:sqlite";
import { existsSync, realpathSync } from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";

test("workspace aggregation, search and calendar navigation use isolated data", async ({ page }) => {
  test.setTimeout(120_000);
  const url = process.env.EVENTRA_E2E_DATABASE_URL ?? "";
  if (!/^file:\.\/eventra-e2e-[a-f0-9-]{36}\.db$/.test(url))
    throw new Error("Workspace fixtures require the unique Playwright SQLite database.");
  const directory = realpathSync("prisma");
  const filename = path.resolve(directory, url.slice(7));
  if (!existsSync(filename) || !realpathSync(filename).startsWith(directory + path.sep))
    throw new Error("The isolated Playwright database must already exist under prisma/.");
  const db = new DatabaseSync(filename);
  const suffix = randomUUID().slice(0, 8);
  try {
    const signup = await page.request.post("/api/auth/register", { data: {
      name: "Analytics fixture " + suffix, email: `analytics-${suffix}@example.test`,
      phone: "+1 415 555 0100", password: "workspace-test-password-2026",
    } });
    expect(signup.status()).toBe(201);
    const startsAt = new Date(Date.now() + 86400000);
    const created = await page.request.post("/api/events", { data: {
      name: "TechFest " + suffix, category: "Technology", startsAt: startsAt.toISOString(),
      endsAt: new Date(startsAt.getTime() + 3600000).toISOString(), capacity: 5000,
      pageConfig: { headline: "TechFest", highlights: [], sections: [], content: {} },
      formConfig: [
        { id: "name", label: "Name", type: "text", required: true, options: [], identityRole: "name" },
        { id: "email", label: "Email", type: "email", required: true, options: [], identityRole: "email" },
      ],
      tickets: [{ name: "General", capacity: 5000 }],
    } });
    expect(created.status()).toBe(201);
    const { event } = await created.json();
    const owned = (await (await page.request.get(`/api/events/${event.id}`)).json()).event;
    const insert = db.prepare('INSERT INTO "Registration" ("id", "publicId", "eventId", "ticketId", "fullName", "email", "phone", "emailStatus", "createdAt") VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)');
    db.exec("PRAGMA foreign_keys = ON; BEGIN");
    try {
      for (let i = 0; i < 3000; i++)
        insert.run(randomUUID(), randomUUID(), event.id, owned.tickets[0].id, `Guest ${i}`, `guest-${i}@example.test`, `555-${i}`, "sent", Date.now());
      db.exec("COMMIT");
    } catch (error) {
      db.exec("ROLLBACK");
      throw error;
    }
    const trend = await (await page.request.get("/api/workspace/analytics?days=7")).json();
    expect(trend.total).toBe(3000);
    expect(trend.trend.reduce((sum: number, item: { count: number }) => sum + item.count, 0)).toBe(3000);
    const search = await (await page.request.get(`/api/workspace/events?q=TECHFEST%20${suffix}`)).json();
    expect(search.events.map((item: { id: string }) => item.id)).toContain(event.id);
    const phone = await (await page.request.get("/api/workspace/attendees?q=555-2999")).json();
    expect(phone.total).toBe(1);
    await page.goto("/calendar");
    const selected = page.locator(".ws-calendar button[aria-pressed=true]");
    const previous = await selected.getAttribute("data-day");
    await page.getByRole("button", { name: "Next month" }).click();
    await expect(selected).not.toHaveAttribute("data-day", previous!);
    await page.getByRole("button", { name: "Week", exact: true }).click();
    await page.getByRole("button", { name: "Next week" }).click();
    await expect(selected).toHaveCount(1);
    let requests = 0;
    page.on("request", (request) => { if (request.url().includes("/api/workspace/events?")) requests++; });
    await page.goto("/dashboard");
    await expect(page.getByRole("heading", { name: "Make it a moment." })).toBeVisible();
    await page.waitForTimeout(400);
    expect(requests).toBe(0);
    await page.keyboard.press("Control+k");
    await expect.poll(() => requests).toBeGreaterThan(0);
    await page.keyboard.press("Escape");
  } finally {
    db.close();
  }
});
