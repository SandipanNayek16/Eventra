import {
  expect,
  request,
  test,
  type APIRequestContext,
} from "@playwright/test";
import sharp from "sharp";
import { randomUUID } from "node:crypto";

const baseURL = "http://127.0.0.1:3100";
const future = new Date(Date.now() + 14 * 86400000);
const eventBody = (name: string, email: string) => ({
  name,
  description: "Integration test event",
  category: "Community",
  venue: "North Hall",
  mode: "In person",
  organizerName: "North Studio",
  organizerEmail: email,
  organizerPhone: "",
  startsAt: future.toISOString(),
  endsAt: new Date(future.getTime() + 3600000).toISOString(),
  capacity: 2,
  themeColor: "#b8fc68",
  pageConfig: {
    headline: "A gathering.",
    highlights: [],
    sections: ["About the event"],
    content: {},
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
      label: "Email address",
      type: "email",
      required: true,
      options: [],
      identityRole: "email",
    },
    {
      id: "phone",
      label: "Phone",
      type: "phone",
      required: false,
      options: [],
      identityRole: "phone",
    },
    {
      id: "count",
      label: "Count",
      type: "number",
      required: false,
      options: [],
    },
    {
      id: "date",
      label: "Arrival date",
      type: "date",
      required: false,
      options: [],
    },
    {
      id: "meal",
      label: "Meal",
      type: "select",
      required: false,
      options: ["Vegan", "Standard"],
    },
    {
      id: "session",
      label: "Session",
      type: "radio",
      required: false,
      options: ["Talk", "Workshop"],
    },
    {
      id: "extras",
      label: "Extras",
      type: "checkbox",
      required: false,
      options: ["Talk", "Workshop"],
    },
    {
      id: "notes",
      label: "Notes",
      type: "textarea",
      required: false,
      options: [],
    },
  ],
  tickets: [
    { name: "Last seat", capacity: 1 },
    { name: "Open category", capacity: 1 },
  ],
});

const validAnswers = (
  email: string,
): Record<string, string | number | string[]> => ({
  "full-name": "Ada Lovelace",
  email,
  phone: "+1 415 555 0100",
  count: 2,
  date: "2027-01-15",
  meal: "Vegan",
  session: "Talk",
  extras: ["Talk", "Workshop"],
  notes: "Please reserve a seat near the aisle.",
});

async function patchOwnedEvent(
  context: APIRequestContext,
  eventId: string,
  data: Record<string, unknown>,
) {
  const current = await context.get(`/api/events/${eventId}`);
  if (!current.ok()) return context.patch(`/api/events/${eventId}`, { data });
  const { event } = await current.json();
  return context.patch(`/api/events/${eventId}`, {
    data: { ...data, expectedRevision: event.revision },
  });
}

async function createOrganization(
  context: APIRequestContext,
  label: string,
  ip: string,
) {
  const email = `${label.toLowerCase().replaceAll(" ", "-")}-${Date.now()}@example.test`;
  const response = await context.post("/api/auth/register", {
    headers: { "x-real-ip": ip },
    data: {
      name: label,
      email,
      phone: "+1 415 555 0100",
      password: "secure-integration-password-2026",
    },
  });
  expect(response.status()).toBe(201);
  const cookie = response.headers()["set-cookie"]?.toLowerCase() ?? "";
  expect(cookie).toContain("httponly");
  const organization = await response.json();
  expect(JSON.stringify(organization)).not.toContain("passwordHash");
  return { id: organization.organization.id as string, email };
}

test("a registration burst never oversells the event or ticket capacity", async () => {
  test.setTimeout(120_000);
  const owner = await request.newContext({ baseURL });
  const guest = await request.newContext({ baseURL });
  try {
    await createOrganization(owner, `Burst Studio ${randomUUID()}`, "198.51.100.20");
    const payload = {
      ...eventBody("Registration burst", "host@example.test"),
      capacity: 5,
      tickets: [{ name: "General", capacity: 5 }],
    };
    const created = await owner.post("/api/events", { data: payload });
    expect(created.status()).toBe(201);
    const { event } = await created.json();
    const owned = await (await owner.get(`/api/events/${event.id}`)).json();
    expect((await owner.post(`/api/events/${event.id}/publish`, { data: { published: true } })).status()).toBe(200);
    const start = performance.now();
    const responses = await Promise.all(Array.from({ length: 24 }, (_, index) =>
      guest.post(`/api/public/events/${event.slug}/register`, {
        headers: { "x-real-ip": "198.51.100.21" },
        data: { ticketId: owned.event.tickets[0].id, answers: validAnswers(`burst-${index}@example.test`) },
      }),
    ));
    const statuses = responses.map((response) => response.status());
    expect(statuses.filter((status) => status === 201)).toHaveLength(5);
    expect(statuses.filter((status) => status === 409)).toHaveLength(19);
    const after = await (await owner.get(`/api/events/${event.id}`)).json();
    expect(after.event.registrationsCount).toBe(5);
    expect(after.event.tickets[0].sold).toBe(5);
    console.info(`24-request registration burst completed in ${Math.round(performance.now() - start)}ms.`);
  } finally {
    await owner.dispose();
    await guest.dispose();
  }
});

test("tenant boundaries, invalid public submissions, event states, and concurrent final-seat reservation", async () => {
  test.setTimeout(90000);
  const owner = await request.newContext({ baseURL });
  const other = await request.newContext({ baseURL });
  const anonymous = await request.newContext({ baseURL });
  try {
    const ownerAccount = await createOrganization(
      owner,
      "North Studio",
      "198.51.100.10",
    );
    await createOrganization(other, "South Studio", "198.51.100.11");
    expect(
      (
        await owner.post("/api/auth/register", {
          headers: { "x-real-ip": "198.51.100.10" },
          data: {
            name: "Duplicate Studio",
            email: ownerAccount.email,
            phone: "+1 415 555 0100",
            password: "secure-integration-password-2026",
          },
        })
      ).status(),
    ).toBe(409);
    expect(
      (
        await owner.post("/api/auth/login", {
          headers: { "x-real-ip": "198.51.100.13" },
          data: { email: ownerAccount.email, password: "incorrect-password" },
        })
      ).status(),
    ).toBe(401);
    expect((await owner.post("/api/auth/logout")).status()).toBe(200);
    expect((await owner.get("/api/session")).status()).toBe(401);
    expect(
      (
        await owner.post("/api/auth/login", {
          headers: { "x-real-ip": "198.51.100.14" },
          data: {
            email: ownerAccount.email,
            password: "secure-integration-password-2026",
          },
        })
      ).status(),
    ).toBe(200);
    expect((await owner.get("/api/session")).status()).toBe(200);
    for (const endpoint of ["/api/dashboard", "/api/events"]) {
      expect((await anonymous.get(endpoint)).status(), endpoint).toBe(401);
    }
    expect(
      (
        await anonymous.post("/api/uploads", {
          multipart: {
            file: {
              name: "empty.txt",
              mimeType: "text/plain",
              buffer: Buffer.from("empty upload"),
            },
          },
        })
      ).status(),
    ).toBe(401);

    const created = await owner.post("/api/events", {
      data: eventBody("Final Seat Gathering", "host@example.test"),
    });
    expect(created.status()).toBe(201);
    const { event: createdEvent } = await created.json();
    const ownedEventResponse = await owner.get(
      `/api/events/${createdEvent.id}`,
    );
    expect(ownedEventResponse.status()).toBe(200);
    const { event } = await ownedEventResponse.json();
    const ticketId = event.tickets.find(
      (ticket: { name: string }) => ticket.name === "Last seat",
    ).id as string;
    const openTicketId = event.tickets.find(
      (ticket: { name: string }) => ticket.name === "Open category",
    ).id as string;
    const slug = event.slug as string;
    const eventId = event.id as string;

    const imageBytes = await sharp({
      create: { width: 4, height: 3, channels: 3, background: "#b8fc68" },
    }).png().toBuffer();
    const uploaded = await owner.post("/api/uploads", {
      multipart: {
        file: { name: "event.png", mimeType: "image/png", buffer: imageBytes },
      },
    });
    expect(uploaded.status()).toBe(201);
    const { url: assetUrl } = await uploaded.json();
    expect((await owner.get(assetUrl)).status()).toBe(200);
    expect((await owner.get(assetUrl)).headers()["cache-control"]).toBe(
      "private, no-store",
    );
    expect((await other.get(assetUrl)).status()).toBe(404);
    const eventWithOwnedImage = {
      ...eventBody("Final Seat Gathering", "host@example.test"),
      expectedRevision: event.revision,
      bannerUrl: assetUrl,
      pageConfig: {
        ...eventBody("Final Seat Gathering", "host@example.test").pageConfig,
        structuredSections: {
          "Speakers & guests": {
            kind: "speakers",
            items: [{ id: "speaker-1", name: "Avery North", imageUrl: assetUrl }],
            alignment: "left",
            background: "default",
            spacing: "comfortable",
            visible: true,
          },
        },
      },
      tickets: event.tickets.map((ticket: { id: string; name: string; capacity: number }) => ({ id: ticket.id, name: ticket.name, capacity: ticket.capacity })),
    };
    expect(
      (
        await patchOwnedEvent(owner, eventId, {
          ...eventWithOwnedImage,
        })
      ).status(),
    ).toBe(200);
    expect(
      (
        await other.post("/api/events", {
          data: {
            ...eventBody("Foreign image", "host@example.test"),
            bannerUrl: assetUrl,
          },
        })
      ).status(),
    ).toBe(400);
    expect(
      (
        await other.post("/api/events", {
          data: {
            ...eventBody("Foreign section image", "host@example.test"),
            pageConfig: {
              ...eventBody("Foreign section image", "host@example.test").pageConfig,
              structuredSections: {
                Speakers: {
                  kind: "speakers",
                  items: [{ id: "speaker-foreign", imageUrl: assetUrl }],
                },
              },
            },
          },
        })
      ).status(),
    ).toBe(400);
    expect(
      (
        await owner.post("/api/uploads", {
          multipart: {
            file: {
              name: "active.svg",
              mimeType: "image/svg+xml",
              buffer: Buffer.from(
                "<svg xmlns='http://www.w3.org/2000/svg'></svg>",
              ),
            },
          },
        })
      ).status(),
    ).toBe(415);

    const malformedForm = eventBody("Malformed Form", "host@example.test");
    malformedForm.formConfig.push({
      id: "broken-choice",
      label: "Broken choice",
      type: "select",
      required: false,
      options: [],
    });
    expect(
      (await owner.post("/api/events", { data: malformedForm })).status(),
    ).toBe(400);

    for (const endpoint of [
      `/api/events/${eventId}`,
      `/api/events/${eventId}/registrations`,
      `/api/events/${eventId}/export`,
    ]) {
      expect((await other.get(endpoint)).status(), endpoint).toBe(404);
    }
    expect((await owner.get(`/api/events/${eventId}/analytics?range=all`)).status()).toBe(200);
    expect((await other.get(`/api/events/${eventId}/analytics?range=all`)).status()).toBe(404);
    expect(
      (
        await other.post(`/api/events/${eventId}/publish`, {
          data: { published: true },
        })
      ).status(),
    ).toBe(404);
    const foreignPatch = await other.patch(`/api/events/${eventId}`, {
      data: eventBody("Intrusion attempt", "other@example.test"),
    });
    expect(foreignPatch.status()).toBe(404);
    expect((await other.delete(`/api/events/${eventId}`)).status()).toBe(404);
    const otherDashboard = await other.get("/api/dashboard");
    expect(JSON.stringify(await otherDashboard.json())).not.toContain(slug);

    expect((await owner.get(`/api/public/events/${slug}`)).status()).toBe(404);
    expect(
      (
        await owner.post(`/api/public/events/${slug}/register`, {
          headers: { "x-real-ip": "198.51.100.12" },
          data: { ticketId, answers: validAnswers("unpublished@example.test") },
        })
      ).status(),
    ).toBe(404);

    expect(
      (
        await owner.post(`/api/events/${eventId}/publish`, {
          data: { published: true },
        })
      ).status(),
    ).toBe(200);
    expect((await anonymous.get(assetUrl)).status()).toBe(200);

    const replacementImage = await owner.post("/api/uploads", {
      multipart: {
        file: { name: "replacement.png", mimeType: "image/png", buffer: imageBytes },
      },
    });
    expect(replacementImage.status()).toBe(201);
    const { url: replacementUrl } = await replacementImage.json();
    const publishedA = (await (await owner.get(`/api/events/${eventId}`)).json()).event;
    const draftMedia = await patchOwnedEvent(owner, eventId, {
      ...eventWithOwnedImage,
      expectedRevision: publishedA.revision,
      bannerUrl: replacementUrl,
      pageConfig: {
        ...eventWithOwnedImage.pageConfig,
        structuredSections: {
          "Speakers & guests": {
            ...eventWithOwnedImage.pageConfig.structuredSections["Speakers & guests"],
            items: [{ id: "speaker-1", name: "Avery North", imageUrl: replacementUrl }],
          },
        },
      },
    });
    expect(draftMedia.status()).toBe(200);
    expect((await anonymous.get(assetUrl)).status()).toBe(200);
    expect((await anonymous.get(replacementUrl)).status()).toBe(404);
    expect((await other.get(replacementUrl)).status()).toBe(404);

    expect(
      (
        await owner.post(`/api/events/${eventId}/publish`, {
          data: { published: true },
        })
      ).status(),
    ).toBe(200);
    expect((await anonymous.get(assetUrl)).status()).toBe(404);
    expect((await anonymous.get(replacementUrl)).status()).toBe(200);
    // Once the asset is in the published snapshot it is intentionally public.
    expect((await other.get(replacementUrl)).status()).toBe(200);
    const publishedStructuredMedia = (await (await anonymous.get(`/api/public/events/${slug}`)).json()).event.pageConfig.structuredSections["Speakers & guests"].items[0].imageUrl;
    expect(publishedStructuredMedia).toBe(replacementUrl);
    expect(
      (
        await owner.post(`/api/events/${eventId}/publish`, {
          data: { published: false },
        })
      ).status(),
    ).toBe(200);
    expect((await anonymous.get(replacementUrl)).status()).toBe(404);
    expect(
      (
        await owner.post(`/api/events/${eventId}/publish`, {
          data: { published: true },
        })
      ).status(),
    ).toBe(200);
    const availabilityUrl = `/api/public/events/${slug}`;
    expect((await (await anonymous.get(availabilityUrl)).json()).event.availability).toMatchObject({
      canRegister: true,
      reason: null,
    });
    const operationalBase = {
      ...eventWithOwnedImage,
      registrationOpens: null,
      registrationCloses: null,
    };
    const opensTomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
    expect(
      (
        await patchOwnedEvent(owner, eventId, {
          ...operationalBase,
          registrationOpens: opensTomorrow,
        })
      ).status(),
    ).toBe(200);
    expect((await (await anonymous.get(availabilityUrl)).json()).event.availability).toMatchObject({
      canRegister: false,
      reason: "not-open",
    });
    expect(
      (
        await anonymous.post(`/api/public/events/${slug}/register`, {
          headers: { "x-real-ip": "198.51.100.18" },
          data: { ticketId: openTicketId, answers: validAnswers("opens@example.test") },
        })
      ).status(),
    ).toBe(409);
    expect(
      (
        await patchOwnedEvent(owner, eventId, {
          ...operationalBase,
          registrationCloses: new Date(Date.now() - 1000).toISOString(),
        })
      ).status(),
    ).toBe(200);
    expect((await (await anonymous.get(availabilityUrl)).json()).event.availability).toMatchObject({
      canRegister: false,
      reason: "registration-ended",
    });
    expect(
      (
        await patchOwnedEvent(owner, eventId, {
          ...operationalBase,
          startsAt: new Date(Date.now() - 60_000).toISOString(),
          endsAt: new Date(Date.now() + 60_000).toISOString(),
        })
      ).status(),
    ).toBe(200);
    const draftDateAvailability = (await (await anonymous.get(availabilityUrl)).json()).event;
    expect(draftDateAvailability.startsAt).toBe(future.toISOString());
    expect(draftDateAvailability.availability.canRegister).toBe(true);
    expect(
      (
        await patchOwnedEvent(owner, eventId, operationalBase)
      ).status(),
    ).toBe(200);
    const publishedRevision = await owner.get(`/api/events/${eventId}`);
    const publishedEventData = (await publishedRevision.json()).event;
    const draftEdit = {
      ...eventBody("Changed Draft Name", "host@example.test"),
      expectedRevision: publishedEventData.revision,
      tickets: publishedEventData.tickets.map((ticket: { id: string; name: string; capacity: number }) => ({
        id: ticket.id,
        name: ticket.name,
        capacity: ticket.capacity,
      })),
      pageConfig: {
        ...publishedEventData.pageConfig,
        headline: "A draft headline only.",
      },
    };
    expect((await owner.patch(`/api/events/${eventId}`, { data: draftEdit })).status()).toBe(200);
    const publishedView = await anonymous.get(`/api/public/events/${slug}`);
    const publishedPayloadAfterDraft = await publishedView.json();
    expect(publishedPayloadAfterDraft.event.name).toBe("Final Seat Gathering");
    expect(publishedPayloadAfterDraft.event.pageConfig.headline).toBe("A gathering.");
    const staleSave = await owner.patch(`/api/events/${eventId}`, {
      data: { ...draftEdit, name: "Stale overwrite" },
    });
    expect(staleSave.status()).toBe(409);
    const publicPayload = await (
      await anonymous.get(`/api/public/events/${slug}`)
    ).json();
    expect(publicPayload.event).not.toHaveProperty("organizationId");
    expect(publicPayload.event).not.toHaveProperty("formVersion");
    expect(publicPayload.event).not.toHaveProperty("publishedFormConfig");
    expect(
      (
        await owner.post(`/api/events/${eventId}/publish`, {
          headers: { origin: "https://attacker.example" },
          data: { closed: true },
        })
      ).status(),
    ).toBe(403);
    const invalidCases: Array<
      [string, Record<string, string | number | string[]>]
    > = [
      [
        "required name",
        { ...validAnswers("required@example.test"), "full-name": "" },
      ],
      ["email", { ...validAnswers("invalid-email"), email: "invalid-email" }],
      ["phone", { ...validAnswers("phone@example.test"), phone: "---------" }],
      ["number", { ...validAnswers("number@example.test"), count: "many" }],
      ["date", { ...validAnswers("date@example.test"), date: "2027-02-31" }],
      ["choice", { ...validAnswers("choice@example.test"), meal: "Other" }],
    ];
    for (const [index, [label, answers]] of invalidCases.entries()) {
      const result = await owner.post(`/api/public/events/${slug}/register`, {
        headers: { "x-real-ip": `198.51.100.${20 + index}` },
        data: { ticketId, answers },
      });
      expect(result.status(), label).toBe(400);
    }
    const invalidTicket = await owner.post(
      `/api/public/events/${slug}/register`,
      {
        headers: { "x-real-ip": "198.51.100.30" },
        data: {
          ticketId: "not-this-event",
          answers: validAnswers("ticket@example.test"),
        },
      },
    );
    expect(invalidTicket.status()).toBe(400);
    expect(
      (
        await owner.post(`/api/public/events/${slug}/register`, {
          headers: { "x-real-ip": "198.51.100.34" },
          data: {
            ticketId,
            answers: {
              ...validAnswers("unexpected@example.test"),
              secret: "unexpected value",
            },
          },
        })
      ).status(),
    ).toBe(400);

    const ticketDefinitions = event.tickets.map(
      (ticket: { id: string; name: string; capacity: number }) => ({
        id: ticket.id,
        name: ticket.name,
        capacity: ticket.capacity,
      }),
    );
    const futureOpen = {
      ...eventBody("Final Seat Gathering", "host@example.test"),
      tickets: ticketDefinitions,
      registrationOpens: new Date(Date.now() + 3600000).toISOString(),
    };
    const openWindowUpdate = await patchOwnedEvent(owner, eventId, futureOpen);
    expect(openWindowUpdate.status(), JSON.stringify(await openWindowUpdate.json())).toBe(200);
    const beforeOpen = await owner.post(`/api/public/events/${slug}/register`, {
      headers: { "x-real-ip": "198.51.100.32" },
      data: {
        ticketId: openTicketId,
        answers: validAnswers("before-open@example.test"),
      },
    });
    expect(beforeOpen.status()).toBe(409);

    const pastClose = {
      ...futureOpen,
      registrationOpens: null,
      registrationCloses: new Date(Date.now() - 60000).toISOString(),
    };
    expect(
      (
        await patchOwnedEvent(owner, eventId, pastClose)
      ).status(),
    ).toBe(200);
    const afterClose = await owner.post(`/api/public/events/${slug}/register`, {
      headers: { "x-real-ip": "198.51.100.33" },
      data: {
        ticketId: openTicketId,
        answers: validAnswers("after-close@example.test"),
      },
    });
    expect(afterClose.status()).toBe(409);
    const resetWindow = {
      ...futureOpen,
      registrationOpens: null,
      registrationCloses: null,
    };
    expect(
      (
        await patchOwnedEvent(owner, eventId, resetWindow)
      ).status(),
    ).toBe(200);

    expect(
      (
        await owner.post(`/api/events/${eventId}/publish`, {
          data: { closed: true },
        })
      ).status(),
    ).toBe(200);
    const closed = await owner.post(`/api/public/events/${slug}/register`, {
      headers: { "x-real-ip": "198.51.100.31" },
      data: { ticketId, answers: validAnswers("closed@example.test") },
    });
    expect(closed.status()).toBe(409);
    expect(
      (
        await owner.post(`/api/events/${eventId}/publish`, {
          data: { closed: false },
        })
      ).status(),
    ).toBe(200);

    const attempts = await Promise.all(
      Array.from({ length: 20 }, (_, index) =>
        owner.post(`/api/public/events/${slug}/register`, {
          headers: { "x-real-ip": `198.51.100.${40 + index}` },
          data: {
            ticketId,
            answers: validAnswers(`category-race-${index}@example.test`),
          },
        }),
      ),
    );
    const categoryRaceStatuses = attempts.map((response) => response.status());
    expect(
      categoryRaceStatuses.filter((status) => status === 201),
    ).toHaveLength(1);
    expect(
      categoryRaceStatuses.filter((status) => status === 409),
      `Expected one successful reservation and nineteen sold-out responses; received ${categoryRaceStatuses.join(", ")}`,
    ).toHaveLength(19);
    const updated = await owner.get(`/api/events/${eventId}`);
    const { event: saved } = await updated.json();
    expect(saved.registrationsCount).toBe(1);
    expect(
      saved.tickets.find(
        (ticket: { name: string }) => ticket.name === "Last seat",
      ).sold,
    ).toBe(1);
    expect(
      saved.tickets.find(
        (ticket: { name: string }) => ticket.name === "Open category",
      ).sold,
    ).toBe(0);

    const secondCategory = await owner.post(
      `/api/public/events/${slug}/register`,
      {
        headers: { "x-real-ip": "198.51.100.42" },
        data: {
          ticketId: openTicketId,
          answers: validAnswers("other-category@example.test"),
        },
      },
    );
    expect(secondCategory.status()).toBe(201);
    const searched = await owner.get(
      `/api/events/${eventId}/registrations?q=Ada`,
    );
    const searchedData = await searched.json();
    expect(searched.status(), JSON.stringify(searchedData)).toBe(200);
    const registrations = searchedData.registrations;
    expect(registrations, JSON.stringify(searchedData)).toHaveLength(2);
    const firstPage = await owner.get(
      `/api/events/${eventId}/registrations?q=Ada&page=1&pageSize=1`,
    );
    const firstPageData = await firstPage.json();
    expect(firstPageData.registrations).toHaveLength(1);
    expect(firstPageData.total).toBe(2);
    expect(firstPageData.totalPages).toBe(2);
    const typedValues = new Map(
      registrations[0].answers.map(
        (answer: { fieldId: string; valueJson: unknown }) => [
          answer.fieldId,
          answer.valueJson,
        ],
      ),
    );
    expect(typedValues.get("count")).toBe(2);
    expect(typedValues.get("extras")).toEqual(["Talk", "Workshop"]);
    expect(
      (
        await (
          await owner.get(`/api/events/${eventId}/registrations?q=415`)
        ).json()
      ).registrations,
    ).toHaveLength(2);
    const categoryFiltered = await owner.get(
      `/api/events/${eventId}/registrations?ticket=${encodeURIComponent(ticketId)}`,
    );
    expect((await categoryFiltered.json()).registrations).toHaveLength(1);
    const registrationDate = registrations[0].createdAt.slice(0, 10);
    const dateFiltered = await owner.get(
      `/api/events/${eventId}/registrations?from=${registrationDate}&to=${registrationDate}`,
    );
    expect((await dateFiltered.json()).registrations).toHaveLength(2);
    const csv = await owner.get(`/api/events/${eventId}/export`);
    expect(csv.status()).toBe(200);
    const csvText = await csv.text();
    expect(csvText).toContain("Ada Lovelace");
    expect(csvText).toContain("Count [count]");
    const eventFull = await owner.post(`/api/public/events/${slug}/register`, {
      headers: { "x-real-ip": "198.51.100.43" },
      data: {
        ticketId: openTicketId,
        answers: validAnswers("event-full@example.test"),
      },
    });
    expect(eventFull.status()).toBe(409);
    const full = await owner.get(`/api/events/${eventId}`);
    expect((await full.json()).event.registrationsCount).toBe(2);
    expect(
      (
        await patchOwnedEvent(owner, eventId, {
            ...eventBody("Final Seat Gathering", "host@example.test"),
            capacity: 1,
            tickets: ticketDefinitions,
        })
      ).status(),
    ).toBe(400);
    expect(
      (await (await owner.get(`/api/events/${eventId}`)).json()).event.capacity,
    ).toBe(2);

    const eventCapacityData = {
      ...eventBody("Event Capacity Race", "host@example.test"),
      capacity: 1,
      tickets: [{ name: "Wide category", capacity: 20 }],
    };
    const eventCapacityCreated = await owner.post("/api/events", {
      data: eventCapacityData,
    });
    expect(eventCapacityCreated.status()).toBe(201);
    const { event: capacityEvent } = await eventCapacityCreated.json();
    const capacityOwnerRead = await owner.get(
      `/api/events/${capacityEvent.id}`,
    );
    const { event: capacityEventWithTickets } = await capacityOwnerRead.json();
    expect(
      (
        await owner.post(`/api/events/${capacityEvent.id}/publish`, {
          data: { published: true },
        })
      ).status(),
    ).toBe(200);
    const eventRace = await Promise.all(
      Array.from({ length: 20 }, (_, index) =>
        owner.post(`/api/public/events/${capacityEvent.slug}/register`, {
          headers: { "x-real-ip": `198.51.101.${index + 1}` },
          data: {
            ticketId: capacityEventWithTickets.tickets[0].id,
            answers: validAnswers(`event-race-${index}@example.test`),
          },
        }),
      ),
    );
    expect(
      eventRace.filter((response) => response.status() === 201),
    ).toHaveLength(1);
    expect(
      eventRace.filter((response) => response.status() === 409),
    ).toHaveLength(19);
    const capacityAfterRace = await owner.get(
      `/api/events/${capacityEvent.id}`,
    );
    expect((await capacityAfterRace.json()).event.registrationsCount).toBe(1);

    const idempotentData = {
      ...eventBody("Idempotent Registration", "host@example.test"),
      capacity: 2,
      tickets: [{ name: "One pass", capacity: 2 }],
    };
    const idempotentCreate = await owner.post("/api/events", {
      data: idempotentData,
    });
    expect(idempotentCreate.status()).toBe(201);
    const { event: idempotentEvent } = await idempotentCreate.json();
    const idempotentOwner = await owner.get(
      `/api/events/${idempotentEvent.id}`,
    );
    const { event: idempotentWithTickets } = await idempotentOwner.json();
    expect(
      (
        await owner.post(`/api/events/${idempotentEvent.id}/publish`, {
          data: { published: true },
        })
      ).status(),
    ).toBe(200);
    const registrationInput = {
      ticketId: idempotentWithTickets.tickets[0].id,
      answers: { "full-name": "Ida Retry", email: "ida-retry@example.test" },
    };
    const requestKey = crypto.randomUUID();
    const firstAttempt = await owner.post(
      `/api/public/events/${idempotentEvent.slug}/register`,
      { headers: { "Idempotency-Key": requestKey }, data: registrationInput },
    );
    const retryAttempt = await owner.post(
      `/api/public/events/${idempotentEvent.slug}/register`,
      { headers: { "Idempotency-Key": requestKey }, data: registrationInput },
    );
    expect(firstAttempt.status()).toBe(201);
    const firstRegistrationResponse = await firstAttempt.json();
    expect(firstRegistrationResponse.registration.email).toBeUndefined();
    expect(firstRegistrationResponse.registration.fullName).toBeUndefined();
    expect(retryAttempt.status()).toBe(200);
    expect((await retryAttempt.json()).registration.reference).toBe(
      firstRegistrationResponse.registration.reference,
    );
    expect((await retryAttempt.json()).registration.confirmationToken).toBe(
      firstRegistrationResponse.registration.confirmationToken,
    );
    expect(firstRegistrationResponse.registration.verificationToken).toBeUndefined();
    expect(firstRegistrationResponse.registration.ticketDownloadToken).toBeUndefined();
    const concurrentInput = {
      ...registrationInput,
      answers: {
        ...registrationInput.answers,
        email: "ida-concurrent@example.test",
      },
    };
    const concurrentKey = crypto.randomUUID();
    const concurrentIdempotent = await Promise.all(
      Array.from({ length: 2 }, () =>
        owner.post(`/api/public/events/${idempotentEvent.slug}/register`, {
          headers: { "Idempotency-Key": concurrentKey },
          data: concurrentInput,
        }),
      ),
    );
    expect(
      concurrentIdempotent.map((response) => response.status()).sort(),
    ).toEqual([200, 201]);
    expect(
      (await concurrentIdempotent[0].json()).registration.confirmationToken,
    ).toBe((await concurrentIdempotent[1].json()).registration.confirmationToken);
    expect(
      (
        await owner.post(`/api/events/${idempotentEvent.id}/publish`, {
          data: { closed: true },
        })
      ).status(),
    ).toBe(200);
    const closedReplay = await owner.post(
      `/api/public/events/${idempotentEvent.slug}/register`,
      { headers: { "Idempotency-Key": requestKey }, data: registrationInput },
    );
    expect(closedReplay.status()).toBe(200);
    const updatedForm = idempotentData.formConfig.map((field) =>
      field.id === "full-name" ? { ...field, label: "Attendee name" } : field,
    );
    expect(
      (
        await patchOwnedEvent(owner, idempotentEvent.id, {
            ...idempotentData,
            formConfig: updatedForm,
            tickets: [
              {
                id: idempotentWithTickets.tickets[0].id,
                name: "One pass",
                capacity: 2,
              },
            ],
        })
      ).status(),
    ).toBe(200);
    expect(
      (
        await owner.post(`/api/events/${idempotentEvent.id}/publish`, {
          data: { published: true, closed: false },
        })
      ).status(),
    ).toBe(200);
    const changedFormReplay = await owner.post(
      `/api/public/events/${idempotentEvent.slug}/register`,
      { headers: { "Idempotency-Key": requestKey }, data: registrationInput },
    );
    expect(changedFormReplay.status()).toBe(200);
    expect(
      (
        await owner.post(`/api/events/${idempotentEvent.id}/publish`, {
          data: { published: false },
        })
      ).status(),
    ).toBe(200);
    const unpublishedReplay = await owner.post(
      `/api/public/events/${idempotentEvent.slug}/register`,
      { headers: { "Idempotency-Key": requestKey }, data: registrationInput },
    );
    expect(unpublishedReplay.status()).toBe(200);
    expect(
      (
        await owner.post(`/api/public/events/${idempotentEvent.slug}/register`, {
          headers: { "Idempotency-Key": requestKey },
          data: {
            ...registrationInput,
            answers: { ...registrationInput.answers, email: "other@example.test" },
          },
        })
      ).status(),
    ).toBe(409);
    expect(
      (await (await owner.get(`/api/events/${idempotentEvent.id}`)).json())
        .event.registrationsCount,
    ).toBe(2);

    const multiCategoryData = {
      ...eventBody("Multi Category Race", "host@example.test"),
      capacity: 20,
      tickets: [
        { name: "Category A", capacity: 10 },
        { name: "Category B", capacity: 10 },
      ],
    };
    const multiCreated = await owner.post("/api/events", {
      data: multiCategoryData,
    });
    expect(multiCreated.status()).toBe(201);
    const { event: multiEvent } = await multiCreated.json();
    const multiOwnerRead = await owner.get(`/api/events/${multiEvent.id}`);
    const { event: multiEventWithTickets } = await multiOwnerRead.json();
    expect(
      (
        await owner.post(`/api/events/${multiEvent.id}/publish`, {
          data: { published: true },
        })
      ).status(),
    ).toBe(200);
    const multiRequests = await Promise.all(
      Array.from({ length: 20 }, (_, index) =>
        owner.post(`/api/public/events/${multiEvent.slug}/register`, {
          headers: { "x-real-ip": `198.51.102.${index + 1}` },
          data: {
            ticketId: multiEventWithTickets.tickets[index % 2].id,
            answers: validAnswers(`multi-race-${index}@example.test`),
          },
        }),
      ),
    );
    expect(
      multiRequests.every((response) => response.status() === 201),
      `Expected twenty registrations; received ${multiRequests.map((response) => response.status()).join(", ")}`,
    ).toBe(true);
    const multiAfterRace = await owner.get(`/api/events/${multiEvent.id}`);
    const { event: multiSaved } = await multiAfterRace.json();
    expect(multiSaved.registrationsCount).toBe(20);
    expect(
      multiSaved.tickets.every(
        (ticket: { sold: number; capacity: number }) =>
          ticket.sold === ticket.capacity,
      ),
    ).toBe(true);

    expect(
      (
        await owner.post(`/api/events/${eventId}/publish`, {
          data: { published: false },
        })
      ).status(),
    ).toBe(200);
    expect((await owner.get(`/api/public/events/${slug}`)).status()).toBe(404);
    expect(
      (
        await owner.post(`/api/public/events/${slug}/register`, {
          headers: { "x-real-ip": "198.51.100.50" },
          data: {
            ticketId,
            answers: validAnswers("after-unpublish@example.test"),
          },
        })
      ).status(),
    ).toBe(404);
  } finally {
    await owner.dispose();
    await other.dispose();
    await anonymous.dispose();
  }
});
