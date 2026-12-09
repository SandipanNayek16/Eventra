import { expect, test } from "@playwright/test";
import { randomUUID } from "node:crypto";

test("a registration validated against form A conflicts if form B publishes before reservation", async ({ page }) => {
  const suffix = randomUUID().slice(0, 8);
  const organization = await page.request.post("/api/auth/register", {
    data: {
      name: "Race Condition Studio",
      email: `race-${suffix}@example.test`,
      phone: "+1 415 555 0100",
      password: "eventra-race-test-password-2026",
    },
  });
  expect(organization.status()).toBe(201);
  const payload = {
    name: `Form Revision Gathering ${suffix}`,
    description: "A deterministic publication race test.",
    category: "Community",
    venue: "North Hall",
    mode: "In person",
    organizerName: "Race Condition Studio",
    organizerEmail: `race-${suffix}@example.test`,
    organizerPhone: "",
    startsAt: new Date(Date.now() + 86400000).toISOString(),
    endsAt: new Date(Date.now() + 90000000).toISOString(),
    capacity: 4,
    themeColor: "#b8fc68",
    pageConfig: {
      headline: "A gathering.",
      highlights: [],
      sections: ["About the event"],
      content: { "About the event": "A gathering." },
    },
    formConfig: [
      { id: "full-name", label: "Full name", type: "text", required: true, options: [], identityRole: "name" },
      { id: "email", label: "Email address", type: "email", required: true, options: [], identityRole: "email" },
    ],
    tickets: [{ name: "General admission", capacity: 4 }],
  };
  const created = await page.request.post("/api/events", { data: payload });
  expect(created.status()).toBe(201);
  const { event } = await created.json();
  const current = await page.request.get(`/api/events/${event.id}`);
  const { event: editable } = await current.json();
  const ticketId = editable.tickets[0].id;
  expect(
    (
      await page.request.post(`/api/events/${event.id}/publish`, {
        data: { published: true },
      })
    ).status(),
  ).toBe(200);

  const barrierToken = randomUUID();
  const registration = page.request.post(
    `/api/public/events/${event.slug}/register`,
    {
      headers: {
        "Idempotency-Key": randomUUID(),
        "x-eventra-test-publish-race": barrierToken,
      },
      data: {
        ticketId,
        answers: {
          "full-name": "Ada Lovelace",
          email: `ada-${suffix}@example.test`,
        },
      },
    },
  );

  await expect
    .poll(async () => {
      const response = await page.request.get(
        `/api/test-hooks/registration-barrier/${barrierToken}`,
      );
      return response.status();
    })
    .toBe(200);

  const latest = (await (await page.request.get(`/api/events/${event.id}`)).json()).event;
  const edited = await page.request.patch(`/api/events/${event.id}`, {
    data: {
      ...payload,
      expectedRevision: latest.revision,
      formConfig: payload.formConfig.map((field) =>
        field.id === "full-name" ? { ...field, label: "Attendee name" } : field,
      ),
      tickets: editable.tickets.map((ticket: { id: string; name: string; capacity: number }) => ({
        id: ticket.id,
        name: ticket.name,
        capacity: ticket.capacity,
      })),
    },
  });
  expect(edited.status()).toBe(200);
  expect(
    (
      await page.request.post(`/api/events/${event.id}/publish`, {
        data: { published: true },
      })
    ).status(),
  ).toBe(200);
  expect(
    (
      await page.request.post(
        `/api/test-hooks/registration-barrier/${barrierToken}`,
      )
    ).status(),
  ).toBe(200);

  const staleAttempt = await registration;
  expect(staleAttempt.status()).toBe(409);
  expect(await staleAttempt.json()).toMatchObject({
    code: "PUBLISHED_FORM_CHANGED",
  });
  const state = (await (await page.request.get(`/api/events/${event.id}`)).json()).event;
  expect(state.registrationsCount).toBe(0);
  const publicEvent = (await (await page.request.get(`/api/public/events/${event.slug}`)).json()).event;
  expect(publicEvent.formConfig[0].label).toBe("Attendee name");
});
