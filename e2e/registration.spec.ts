import { expect, request, test } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import sharp from "sharp";

const output = "outputs/eventra-builder-review";

test("organizer publishes an event and attendees can register", async ({ page }) => {
  await mkdir(output, { recursive: true });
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
  await expect(page.getByRole("heading", { name: "Make it a moment." })).toBeVisible();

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

  const publicResponse=await page.request.get(`/event/${event.slug}`);
  expect(publicResponse.ok()).toBeTruthy();
  const html=await publicResponse.text();
  expect(html).toContain("<title>"+eventPayload.name+" | EVENTRA</title>");
  expect(html).toContain('property="og:title"');
  expect(html).toContain('type="application/ld+json"');
  expect(html).toContain("Choose your pass");
  await page.goto(`/event/${event.slug}`);
  await expect(page.getByRole("heading", { name: event.name })).toBeVisible();
  await page.locator(".public-form input").nth(0).fill("ঋতু সেন · हिंदी · José");
  await page.locator('.public-form input[type="email"]').fill(`ada-${suffix}@example.test`);
  // Observe the actual outgoing page while the header is still mounted.
  await page.evaluate(() => {
    const header = document.querySelector("[data-event-transition-image]")!;
    const curtain = document.querySelector(".route-curtain")!;
    const observer = new MutationObserver(() => {
      const surface = curtain.querySelector(".route-event");
      if (!surface) return;
      const background = getComputedStyle(header).backgroundImage;
      if (header.isConnected && background !== "none" && getComputedStyle(surface).backgroundImage === background)
        curtain.setAttribute("data-captured-event", "true");
      observer.disconnect();
    });
    observer.observe(curtain, { childList: true });
  });
  const registrationResponse = page.waitForResponse((response) =>
    response.url().endsWith(`/api/public/events/${event.slug}/register`) && response.request().method() === "POST",
  );
  let freshAttemptRecoveryProbes = 0;
  page.on("request", (observed) => {
    if (
      observed.url().endsWith(`/api/public/events/${event.slug}/register`) &&
      observed.method() === "GET"
    )
      freshAttemptRecoveryProbes += 1;
  });
  await page.getByRole("button", { name: "Complete free registration" }).click();
  const submitted = await registrationResponse;
  const submittedBody = await submitted.json();
  expect(submitted.status(), JSON.stringify(submittedBody)).toBe(201);
  expect(freshAttemptRecoveryProbes).toBe(0);
  await expect(page.locator(".route-curtain")).toHaveAttribute("data-captured-event", "true");
  await expect(page).toHaveURL(/\/confirmation\/[A-Za-z0-9_-]{43}$/, { timeout: 10000 });
  await expect(page.getByRole("heading", { name: "Your place is confirmed." })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Your ticket is ready." })).toBeVisible();
  await expect(page.getByText("Explore the interactive pass")).toBeVisible();
  await page.getByText("Explore the interactive pass").click();
  await expect(page.getByText("Decorative preview. Your admission details and download remain above.")).toBeVisible();
  await page.getByText("Explore the interactive pass").click();
  await page.screenshot({ path: `${output}/ticket-confirmation.png`, fullPage: true, animations: "disabled", style: "nextjs-portal { display:none!important; }" });
  const reference = submittedBody.registration.reference;
  const confirmationToken = submittedBody.registration.confirmationToken;
  expect(submittedBody.registration.publicId).toBeUndefined();
  expect(submittedBody.registration.verificationToken).toBeUndefined();
  expect(submittedBody.registration.ticketDownloadToken).toBeUndefined();
  expect(reference).toMatch(/^EV-[A-F0-9-]{36}$/);
  expect(confirmationToken).toMatch(/^[A-Za-z0-9_-]{43}$/);
  expect(new URL(page.url()).pathname).toBe("/confirmation/" + confirmationToken);
  const verificationToken = await page.locator(".ticket-preview-qr").getAttribute("data-verification-token");
  const downloadHref = await page.getByRole("link", { name: "Download ticket" }).getAttribute("href");
  const downloadToken = new URL(downloadHref!, page.url()).pathname.split("/").at(-1);
  expect(verificationToken).toMatch(/^[A-Za-z0-9_-]{43}$/);
  expect(downloadToken).toMatch(/^[A-Za-z0-9_-]{43}$/);
  expect(verificationToken).not.toBe(reference);
  expect(downloadToken).not.toBe(reference);
  expect(confirmationToken).not.toBe(reference);
  expect(confirmationToken).not.toBe(verificationToken);
  expect(confirmationToken).not.toBe(downloadToken);
  expect(verificationToken).not.toBe(downloadToken);

  for (const publicIdentifier of [reference, verificationToken, downloadToken]) {
    expect((await page.request.get("/confirmation/" + publicIdentifier)).status()).toBe(404);
  }
  for (const publicIdentifier of [reference, verificationToken, confirmationToken])
    expect((await page.request.get("/api/tickets/download/" + publicIdentifier)).status()).toBe(404);
  expect((await page.request.get("/api/tickets/download/" + confirmationToken)).status()).toBe(404);
  const ticketDownload = await page.request.get("/api/tickets/download/" + downloadToken);
  expect(ticketDownload.status()).toBe(200);
  expect(ticketDownload.headers()["content-type"]).toContain("application/pdf");
  const ticketPdf = Buffer.from(await ticketDownload.body());
  expect(ticketPdf.subarray(0, 4).toString("ascii")).toBe("%PDF");
  await writeFile(`${output}/ticket-download-review.pdf`, ticketPdf);
  const verification = await page.request.get("/api/tickets/verify/" + verificationToken);
  expect(verification.status()).toBe(200);
  expect(await verification.json()).toEqual({ valid: true });
  const confirmationAsQr = await page.request.get("/api/tickets/verify/" + reference);
  expect(confirmationAsQr.status()).toBe(404);
  expect(await confirmationAsQr.json()).toEqual({ valid: false });
  const invalidVerification = await page.request.get("/api/tickets/verify/EV-00000000-0000-4000-8000-000000000000");
  expect(invalidVerification.status()).toBe(404);
  expect(await invalidVerification.json()).toEqual({ valid: false });
  const analyticsResponse = await page.request.get(`/api/events/${event.id}/analytics?range=all`);
  expect(analyticsResponse.status()).toBe(200);
  const analytics = await analyticsResponse.json();
  expect(analytics).toMatchObject({ total: 1, registrationsAllTime: 1, utilization: 50 });
  expect(analytics.ticketDistribution.find((item: { name: string }) => item.name === "General admission").count).toBe(1);
  const confirmationResponse = await page.request.get(page.url());
  expect(confirmationResponse.headers()["cache-control"]).toContain("no-store");
  expect(confirmationResponse.headers()["referrer-policy"]).toBe("no-referrer");
  expect(confirmationResponse.headers()["x-robots-tag"]).toContain("noindex");
  await confirmationResponse.dispose();

  const revisionResponse = await page.request.get(`/api/events/${event.id}`);
  const { event: beforeDraftChange } = await revisionResponse.json();
  const draftChange = await page.request.patch(`/api/events/${event.id}`, {
    data: {
      ...eventPayload,
      expectedRevision: beforeDraftChange.revision,
      name: "Unpublished draft title",
      venue: "Unpublished draft venue",
      startsAt: new Date(Date.now() + 30 * 86400000).toISOString(),
      endsAt: new Date(Date.now() + 30 * 86400000 + 10800000).toISOString(),
      tickets: beforeDraftChange.tickets.map((item: { id: string; capacity: number }) => ({
        id: item.id,
        name: "Unpublished ticket title",
        capacity: item.capacity,
      })),
    },
  });
  expect(draftChange.status()).toBe(200);
  await page.reload();
  await expect(page.getByText(event.name, { exact: true })).toBeVisible();
  await expect(page.locator(".confirmation-ticket-preview").getByText(`General admission · ${event.name}`, { exact: true })).toBeVisible();
  await expect(page.getByText("North Hall")).toBeVisible();
  await expect(page.getByText("Unpublished draft title")).toHaveCount(0);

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
  const cancellation = await page.request.post(`/api/events/${event.id}/publish`, {
    data: { cancelled: true },
  });
  expect(cancellation.status()).toBe(200);
  await page.goto("/confirmation/" + confirmationToken);
  await expect(page.getByRole("heading", { name: "This event has been cancelled." })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Cancelled · not valid for admission." })).toBeVisible();
  await expect(page.locator(".confirmation .brand-mark")).toHaveCount(0);
  await expect(page.getByText(/Your place at .* is confirmed/)).toHaveCount(0);
  await expect(page.locator(".confirmation")).not.toContainText("YOU’RE ON THE LIST");
  await page.screenshot({ path: `${output}/ticket-cancelled-confirmation.png`, fullPage: true, animations: "disabled", style: "nextjs-portal { display:none!important; }" });
  const cancelledVerification = await page.request.get("/api/tickets/verify/" + verificationToken);
  expect(cancelledVerification.status()).toBe(200);
  expect(await cancelledVerification.json()).toEqual({ valid: false, state: "event-cancelled" });
  await page.goto("/events/" + event.id + "/analytics");
  const chartData = page.locator(".analytics-data-table summary");
  await expect(chartData).toHaveText("View chart data");
  await chartData.click();
  await expect(page.getByRole("table")).toBeVisible();
  await expect(page.getByRole("columnheader", { name: "Date" })).toBeVisible();
  await expect(page.getByRole("columnheader", { name: "Registrations" })).toBeVisible();
});

test("marketing page renders at mobile width", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await expect(page.getByRole("heading", { name: /make it a moment/i })).toBeVisible();
  await expect(page.getByRole("link", { name: /create your event/i })).toBeVisible();
});

test("a committed registration is recovered after a lost response and page refresh", async ({ page }) => {
  const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const email = `recovery-${suffix}@example.test`;
  const signup = await page.request.post("/api/auth/register", {
    data: {
      name: "Recovery Studio",
      email: `recovery-org-${suffix}@example.test`,
      phone: "+1 415 555 0100",
      password: "eventra-test-password-2026",
    },
  });
  expect(signup.status()).toBe(201);
  const future = new Date(Date.now() + 3 * 86400000);
  const created = await page.request.post("/api/events", {
    data: {
      name: `Lost Response ${suffix}`,
      description: "Retry recovery test.",
      category: "Community",
      venue: "North Hall",
      mode: "In person",
      organizerName: "Recovery Studio",
      organizerEmail: email,
      organizerPhone: "",
      startsAt: future.toISOString(),
      endsAt: new Date(future.getTime() + 3600000).toISOString(),
      capacity: 1,
      themeColor: "#b8fc68",
      pageConfig: {
        headline: "One seat.",
        highlights: [],
        sections: ["About the event"],
        content: { "About the event": "One seat." },
      },
      formConfig: [
        { id: "full-name", label: "Full name", type: "text", required: true, options: [], identityRole: "name" },
        { id: "email", label: "Email address", type: "email", required: true, options: [], identityRole: "email" },
      ],
      tickets: [{ name: "General admission", capacity: 1 }],
    },
  });
  expect(created.status()).toBe(201);
  const { event } = await created.json();
  expect(
    (
      await page.request.post(`/api/events/${event.id}/publish`, {
        data: { published: true },
      })
    ).status(),
  ).toBe(200);

  let loseNextResponse = true;
  let blockRecovery = true;
  await page.route(`**/api/public/events/${event.slug}/register`, async (route) => {
    if (route.request().method() === "GET" && blockRecovery) {
      await route.abort("failed");
      return;
    }
    if (route.request().method() !== "POST") {
      await route.continue();
      return;
    }
    const response = await route.fetch();
    if (loseNextResponse) {
      loseNextResponse = false;
      await route.abort("failed");
      return;
    }
    await route.fulfill({ response });
  });
  await page.goto(`/event/${event.slug}`);
  await page.locator(".public-form input").nth(0).fill("Ada Lovelace");
  await page.locator('.public-form input[type="email"]').fill(`ada-${suffix}@example.test`);
  await page.getByRole("button", { name: "Complete free registration" }).click();
  await expect(page.locator('.public-form [role="alert"]')).toContainText("could not reach");
  const savedKey = await page.evaluate(
    (slug) => sessionStorage.getItem(`eventra-registration:${slug}`),
    event.slug,
  );
  expect(savedKey).toMatch(/^[A-Za-z0-9_-]{16,128}$/);

  blockRecovery = false;
  await page.reload();
  await expect(page).toHaveURL(/\/confirmation\/[A-Za-z0-9_-]{43}$/);
  const recoveredKey = await page.evaluate(
    (slug) => sessionStorage.getItem(`eventra-registration:${slug}`),
    event.slug,
  );
  expect(recoveredKey).toBeNull();
  const state = (await (await page.request.get(`/api/events/${event.id}`)).json()).event;
  expect(state.registrationsCount).toBe(1);
  expect(state.tickets[0].sold).toBe(1);

  const rotationAttempts = await Promise.all(
    Array.from({ length: 31 }, () =>
      page.request.get(`/api/public/events/${event.slug}/register`, {
        headers: { "Idempotency-Key": randomUUID() },
      }),
    ),
  );
  const throttled = rotationAttempts.find((response) => response.status() === 429);
  expect(throttled).toBeTruthy();
  expect(throttled?.headers()["cache-control"]).toContain("no-store");
});

test("organization onboarding supports private upload, profile edits and safe email changes", async ({ page }) => {
  const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const email = `profile-${suffix}@example.test`;
  const password = "eventra-profile-test-password-2026";
  const signup = await page.request.post("/api/auth/register", {
    data: {
      name: "Profile Studio",
      email,
      phone: "+1 415 555 0100",
      password,
      description: "A small event team.",
    },
  });
  expect(signup.status()).toBe(201);
  const { organization } = await signup.json();

  const anonymous = await request.newContext({ baseURL: "http://127.0.0.1:3100" });
  expect((await anonymous.get("/api/organization/profile")).status()).toBe(401);
  await anonymous.dispose();

  const imageBytes = await sharp({
    create: { width: 4, height: 3, channels: 3, background: "#b8fc68" },
  }).png().toBuffer();
  const uploaded = await page.request.post("/api/uploads", {
    multipart: {
      file: { name: "organization.png", mimeType: "image/png", buffer: imageBytes },
    },
  });
  expect(uploaded.status()).toBe(201);
  const { url: logoUrl } = await uploaded.json();
  const profile = await page.request.patch("/api/organization/profile", {
    data: {
      name: "Profile Studio International",
      email,
      phone: "+1 415 555 0199",
      description: "A more detailed studio profile.",
      logoUrl,
    },
  });
  expect(profile.status()).toBe(200);
  expect(await profile.json()).toMatchObject({
    organization: {
      id: organization.id,
      name: "Profile Studio International",
      phone: "+1 415 555 0199",
      description: "A more detailed studio profile.",
      logoUrl,
    },
  });
  expect(
    (
      await page.request.patch("/api/organization/profile", {
        data: {
          name: "Profile Studio International",
          email: `new-${suffix}@example.test`,
          phone: "+1 415 555 0199",
          description: "A more detailed studio profile.",
          logoUrl,
        },
      })
    ).status(),
  ).toBe(403);
  const emailChange = await page.request.patch("/api/organization/profile", {
    data: {
      name: "Profile Studio International",
      email: `new-${suffix}@example.test`,
      phone: "+1 415 555 0199",
      description: "A more detailed studio profile.",
      logoUrl,
      currentPassword: password,
    },
  });
  expect(emailChange.status()).toBe(200);
  const removed = await page.request.patch("/api/organization/profile", {
    data: {
      name: "Profile Studio International",
      email: `new-${suffix}@example.test`,
      phone: "+1 415 555 0199",
      description: "A more detailed studio profile.",
      logoUrl: null,
    },
  });
  expect((await removed.json()).organization.logoUrl).toBeNull();
});
