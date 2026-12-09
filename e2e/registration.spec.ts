import { expect, test } from "@playwright/test";

test("organizer publishes an event and attendees can register", async ({ page }) => {
  const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const email = `organizer-${suffix}@example.test`;
  const signup = await page.request.post("/api/auth/register", {
    data: {
      name: "North Studio",
      email,
      phone: "+1 415 555 0100",
      password: "eventra-test-password-2026",
    },
  });
  expect(signup.status()).toBe(201);

  await page.goto("/dashboard");
  await expect(page.getByRole("heading", { name: "Good things start here." })).toBeVisible();

  const eventPayload = {
    name: `Gathering ${suffix}`,
    description: "An evening for people and ideas.",
    category: "Community",
    venue: "North Hall",
    mode: "In person",
    organizerName: "North Studio",
    organizerEmail: email,
    organizerPhone: "",
    startsAt: new Date(Date.now() + 14 * 86400000).toISOString(),
    endsAt: new Date(Date.now() + 14 * 86400000 + 10800000).toISOString(),
    capacity: 2,
    themeColor: "#b8fc68",
    pageConfig: {
      headline: "A gathering worth remembering.",
      highlights: ["Good people, good ideas."],
      sections: ["About the event"],
      content: { "About the event": "An evening together." },
    },
    formConfig: [
      { id: "full-name", label: "Full name", type: "text", required: true, options: [], identityRole: "name" },
      { id: "email", label: "Email address", type: "email", required: true, options: [], identityRole: "email" },
    ],
    tickets: [{ name: "General admission", capacity: 2 }],
  };
  const created = await page.request.post("/api/events", { data: eventPayload });
  expect(created.status()).toBe(201);
  const { event } = await created.json();
  const ownedEventResponse = await page.request.get(`/api/events/${event.id}`);
  expect(ownedEventResponse.status()).toBe(200);
  const { event: ownedEvent } = await ownedEventResponse.json();
  const ticketId = ownedEvent.tickets[0].id;

  const publish = await page.request.post(`/api/events/${event.id}/publish`, {
    data: { published: true },
  });
  expect(publish.status()).toBe(200);

  await page.goto(`/event/${event.slug}`);
  await expect(page.getByRole("heading", { name: event.name })).toBeVisible();
  await page.locator(".public-form input").nth(0).fill("Ada Lovelace");
  await page.locator('.public-form input[type="email"]').fill(`ada-${suffix}@example.test`);
  await page.getByRole("button", { name: "Complete free registration" }).click();
  await expect(page).toHaveURL(/\/confirmation\/EV-/);
  await expect(page.getByRole("heading", { name: "Your place is confirmed." })).toBeVisible();

  const duplicate = await page.request.post(`/api/public/events/${event.slug}/register`, {
    data: {
      ticketId,
      answers: { "full-name": "Ada Lovelace", email: `ada-${suffix}@example.test` },
    },
  });
  expect(duplicate.status()).toBe(409);

  const second = await page.request.post(`/api/public/events/${event.slug}/register`, {
    data: {
      ticketId,
      answers: { "full-name": "Grace Hopper", email: `grace-${suffix}@example.test` },
    },
  });
  expect(second.status()).toBe(201);

  const full = await page.request.post(`/api/public/events/${event.slug}/register`, {
    data: {
      ticketId,
      answers: { "full-name": "Katherine Johnson", email: `katherine-${suffix}@example.test` },
    },
  });
  expect(full.status()).toBe(409);

  const csv = await page.request.get(`/api/events/${event.id}/export`);
  expect(csv.status()).toBe(200);
  expect(await csv.text()).toContain(`ada-${suffix}@example.test`);
  expect(await csv.text()).toContain(`grace-${suffix}@example.test`);
});

test("marketing page renders at mobile width", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await expect(page.getByRole("heading", { name: /make it a moment/i })).toBeVisible();
  await expect(page.getByRole("link", { name: /create your event/i })).toBeVisible();
});
