import { expect, test, type Page } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { mkdir } from "node:fs/promises";
import sharp from "sharp";

const output = "outputs/eventra-builder-review";

async function organizer(page: Page) {
  const suffix = `builder-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const email = `organizer-${suffix}@example.test`;
  const response = await page.request.post("/api/auth/register", {
    data: {
      name: "North Studio",
      email,
      phone: "+1 415 555 0100",
      password: "eventra-builder-test-2026",
    },
  });
  expect(response.status()).toBe(201);
  return { suffix, email };
}

test("page and form builders preserve drafts, history, templates, and shared preview rendering", async ({
  page,
}) => {
  test.setTimeout(90000);
  page.setDefaultTimeout(8000);
  await mkdir(output, { recursive: true });
  await organizer(page);
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto("/events/new");
  await expect(
    page.getByRole("heading", { name: "Start with the details." }),
  ).toBeVisible();
  await expect(
    page.locator('input[type="datetime-local"]').first(),
  ).not.toHaveValue("");
  await expect(
    page.locator('input[type="datetime-local"]').nth(1),
  ).not.toHaveValue("");
  await page
    .getByPlaceholder("e.g. Night in bloom")
    .fill("The Field Notes Assembly");
  await page.getByRole("tab", { name: "Page design" }).click();

  const sectionNames = [
    "About the event",
    "Schedule",
    "Speakers & guests",
    "Sponsors",
    "Venue details",
    "FAQs",
    "Contact information",
  ];
  for (const name of sectionNames)
    await expect(
      page
        .locator(".builder-preview-well")
        .getByRole("heading", { name, exact: true }),
    ).toBeVisible();
  await expect(
    page.locator(".builder-preview-well [data-landing-template]"),
  ).toHaveAttribute("data-landing-template", "editorial");
  for (const template of ["poster", "minimal", "editorial"]) {
    await page.getByRole("radio", { name: new RegExp(template, "i") }).click();
    await expect(
      page.locator(".builder-preview-well [data-landing-template]"),
    ).toHaveAttribute("data-landing-template", template);
  }
  await page.getByLabel("Heading font").selectOption("Space Grotesk Variable");
  await page.getByLabel("Body font").selectOption("DM Sans Variable");
  await expect(
    page.locator(".builder-preview-well [data-landing-template]"),
  ).toHaveCSS("--display", /Space Grotesk Variable/);
  await page
    .locator(".event-builder")
    .screenshot({
      path: `${output}/desktop-page-builder.png`,
      animations: "disabled",
      style:
        ".app-nav,.builder-toast,nextjs-portal { visibility:hidden!important }",
    });

  await page.getByRole("button", { name: "Tablet viewport" }).click();
  await expect(
    page.getByRole("button", { name: "Tablet viewport" }),
  ).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "Mobile viewport" }).click();
  await expect(page.locator(".builder-preview-well")).toHaveClass(
    /builder-device-mobile/,
  );
  await page
    .locator(".event-builder")
    .screenshot({
      path: `${output}/mobile-page-builder.png`,
      animations: "disabled",
      style:
        ".app-nav,.builder-toast,nextjs-portal { visibility:hidden!important }",
    });
  await page.getByRole("button", { name: "Desktop viewport" }).click();

  await page
    .locator(".builder-section-select")
    .filter({ hasText: "Schedule" })
    .click();
  await page
    .locator("#section-copy")
    .fill("Doors at six. First conversation at seven.");
  await expect(page.locator(".builder-preview-well")).toContainText(
    "Doors at six. First conversation at seven.",
  );
  const structuredSections = [
    {
      name: "Schedule",
      fields: [
        ["Session title", "Opening keynote"],
        ["Start time", "09:30"],
        ["End time", "10:15"],
        ["Speaker", "Avery North"],
        ["Description", "A conversation about thoughtful design."],
        ["Stage or venue", "Main Hall"],
      ],
    },
    {
      name: "Speakers & guests",
      fields: [
        ["Name", "Avery North"],
        ["Designation", "Creative Director"],
        ["Organization", "North Studio"],
        ["Biography", "Avery leads the opening conversation."],
      ],
    },
    {
      name: "Sponsors",
      fields: [
        ["Sponsor name", "Northstar"],
        ["Sponsorship tier", "Presenting partner"],
      ],
    },
    {
      name: "FAQs",
      fields: [
        ["Question", "Is the venue accessible?"],
        ["Answer", "Step-free entry is available."],
      ],
    },
    {
      name: "Venue details",
      fields: [
        ["Venue name", "North Hall"],
        ["Address", "1 Main Street"],
        ["Arrival instructions", "Use the south entrance."],
      ],
    },
    {
      name: "Contact information",
      fields: [
        ["Organizer name", "North Studio"],
        ["Email", "hello@north.example"],
        ["Phone", "+1 415 555 0110"],
        ["Website", "https://north.example"],
      ],
    },
  ];
  for (const section of structuredSections) {
    await page
      .locator(".builder-section-select")
      .filter({ hasText: section.name })
      .click();
    const editor = page.locator(".structured-section-editor");
    await editor.getByRole("button", { name: "Add item" }).click();
    for (const [label, value] of section.fields)
      await editor.getByLabel(label).fill(value);
  }
  await expect(page.locator(".builder-preview-well")).toContainText(
    "Opening keynote",
  );
  await expect(page.locator(".builder-preview-well")).toContainText(
    "Avery North",
  );
  await expect(page.locator(".builder-preview-well")).toContainText(
    "Northstar",
  );
  await expect(page.locator(".builder-preview-well")).toContainText(
    "Is the venue accessible?",
  );
  await expect(page.locator(".builder-preview-well")).toContainText(
    "Use the south entrance.",
  );
  await expect(page.locator(".builder-preview-well")).toContainText(
    "hello@north.example",
  );
  await page
    .locator(".builder-section-select")
    .filter({ hasText: "Schedule" })
    .click();
  await page.getByRole("button", { name: "Duplicate item 1" }).click();
  await expect(page.locator(".structured-item")).toHaveCount(2);
  await page.getByRole("button", { name: "Remove item 2" }).click();
  await expect(page.locator(".structured-item")).toHaveCount(1);
  await page.locator(".builder-add-menu summary").click();
  await page.getByRole("button", { name: "Custom text section" }).click();
  await expect(
    page.locator(".builder-section-row").filter({ hasText: "New section" }),
  ).toHaveCount(1);
  await page.getByRole("button", { name: "Remove section" }).click();
  await expect(
    page.locator(".builder-section-row").filter({ hasText: "New section" }),
  ).toHaveCount(0);
  await page.getByRole("button", { name: "Undo last change" }).click();
  await expect(
    page.locator(".builder-section-row").filter({ hasText: "New section" }),
  ).toHaveCount(1);
  await page.getByRole("button", { name: "Redo last change" }).click();
  await expect(
    page.locator(".builder-section-row").filter({ hasText: "New section" }),
  ).toHaveCount(0);
  const beforeOrder = await page
    .locator(".builder-section-row")
    .allTextContents();
  await page
    .locator(".builder-section-row")
    .first()
    .dragTo(page.locator(".builder-section-row").last());
  expect(
    await page.locator(".builder-section-row").allTextContents(),
  ).not.toEqual(beforeOrder);
  await page.getByRole("button", { name: "Undo last change" }).click();
  await expect
    .poll(() => page.locator(".builder-section-row").allTextContents())
    .toEqual(beforeOrder);

  await page.getByRole("button", { name: "Custom text section" }).click();
  await page.getByLabel("Section title").fill("Event highlights");
  await expect(
    page.locator(".builder-section-row").filter({ hasText: "New section" }),
  ).toHaveCount(0);
  await expect(
    page
      .locator(".builder-section-row")
      .filter({ hasText: "Event highlights" }),
  ).toHaveCount(1);
  const highlightsEditor = page.locator(".structured-section-editor");
  await highlightsEditor.getByRole("button", { name: "Add item" }).click();
  await highlightsEditor.getByLabel("Highlight title").fill("A day for ideas");
  await highlightsEditor
    .getByLabel("Description")
    .fill("Meet the people shaping what comes next.");
  await expect(page.locator(".builder-preview-well")).toContainText(
    "A day for ideas",
  );
  const orderWithHighlights = await page
    .locator(".builder-section-row")
    .allTextContents();
  await page.getByRole("button", { name: "Move About the event down" }).click();
  expect(
    await page.locator(".builder-section-row").allTextContents(),
  ).not.toEqual(orderWithHighlights);
  await page.getByRole("button", { name: "Undo last change" }).click();
  await expect
    .poll(() => page.locator(".builder-section-row").allTextContents())
    .toEqual(orderWithHighlights);

  await page.getByRole("button", { name: "Image gallery section" }).click();
  const galleryEditor = page.locator(".structured-section-editor");
  await galleryEditor.getByRole("button", { name: "Add image" }).click();
  await galleryEditor.getByLabel("Gallery layout").selectOption("filmstrip");
  await galleryEditor
    .getByLabel("Alternative text")
    .fill("Audience gathered in a bright hall");
  await galleryEditor.getByLabel("Caption").fill("An evening for new ideas.");
  const galleryImage = await sharp({
    create: { width: 80, height: 60, channels: 3, background: "#b8fc68" },
  })
    .png()
    .toBuffer();
  await galleryEditor
    .getByLabel("Upload gallery image")
    .setInputFiles({
      name: "event-gallery.png",
      mimeType: "image/png",
      buffer: galleryImage,
    });
  await expect(galleryEditor.locator('input[type="text"]').first()).toHaveValue(
    /\/api\/uploads\//,
  );
  await galleryEditor.getByRole("button", { name: "Add image" }).click();
  await galleryEditor.getByLabel("Alternative text").last().fill("The second gallery view");
  await galleryEditor.getByLabel("Upload gallery image").last().setInputFiles({
    name: "event-gallery-second.png",
    mimeType: "image/png",
    buffer: galleryImage,
  });
  await expect.poll(async () => galleryEditor.locator("input").evaluateAll(
    (inputs) => inputs.filter((input) => input instanceof HTMLInputElement && input.value.includes("/api/uploads/")).length,
  )).toBeGreaterThanOrEqual(2);
  await expect(page.locator(".builder-preview-well")).toContainText(
    "An evening for new ideas.",
  );

  await page.getByRole("button", { name: "Promotional video section" }).click();
  const videoEditor = page.locator(".structured-section-editor");
  await videoEditor.getByRole("button", { name: "Add video" }).click();
  await videoEditor
    .getByLabel("YouTube or Vimeo URL")
    .fill("https://youtu.be/dQw4w9WgXcQ");
  await videoEditor
    .getByLabel("Video caption")
    .fill("A short look at the gathering.");
  await expect(
    videoEditor.getByRole("button", {
      name: "Play A short look at the gathering.",
    }),
  ).toBeVisible();

  await expect(page.locator(".builder-save-state")).toContainText(
    "Local draft saved",
    { timeout: 5000 },
  );
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "The Field Notes Assembly" }),
  ).toBeVisible();
  await expect(page.getByLabel("Heading font")).toHaveValue(
    "Space Grotesk Variable",
  );
  await page
    .locator(".builder-section-select")
    .filter({ hasText: "Schedule" })
    .click();
  await expect(page.locator("#section-copy")).toHaveValue(
    "Doors at six. First conversation at seven.",
  );
  await expect(page.getByLabel("Session title")).toHaveValue("Opening keynote");
  await page
    .locator(".builder-section-select")
    .filter({ hasText: "Speakers & guests" })
    .click();
  await expect(page.getByLabel("Name", { exact: true })).toHaveValue(
    "Avery North",
  );

  await page.getByRole("tab", { name: /Registration form/ }).click();
  const palette = [
    "Short text",
    "Long text",
    "Email",
    "Phone",
    "Number",
    "Dropdown",
    "Single choice",
    "Multiple choice",
    "Date",
  ];
  for (const label of palette)
    await page
      .locator(".builder-field-palette button")
      .filter({ hasText: label })
      .click();
  for (const label of palette)
    await expect(page.locator(".builder-form-canvas")).toContainText(label);
  await expect(
    page.locator(".builder-form-canvas .builder-field-preview"),
  ).toHaveCount(12);
  const fieldOrder = await page
    .locator(".builder-form-list .builder-field-preview")
    .allTextContents();
  await page.getByRole("button", { name: "Move Full name down" }).click();
  expect(
    await page
      .locator(".builder-form-list .builder-field-preview")
      .allTextContents(),
  ).not.toEqual(fieldOrder);
  await page.getByRole("button", { name: "Undo last change" }).click();
  await expect
    .poll(() =>
      page
        .locator(".builder-form-list .builder-field-preview")
        .allTextContents(),
    )
    .toEqual(fieldOrder);
  await page
    .locator(".builder-form-canvas .builder-field-preview")
    .filter({ hasText: "Single choice" })
    .click();
  await page.getByLabel(/Response options/).fill("");
  await expect(page.locator(".builder-validation")).toContainText(
    "Add at least one option",
  );
  await expect(page.getByRole("button", { name: /Save event/ })).toBeDisabled();
  await page.getByRole("button", { name: "Undo last change" }).click();
  await expect(page.locator(".builder-validation")).toHaveCount(0);

  await page.getByLabel("Question label").fill("Which session?");
  await page
    .locator(".builder-form-canvas")
    .getByRole("button", { name: /^Short text Short text Your/ })
    .click();
  await page.getByLabel("Minimum characters").fill("8");
  await page.getByLabel("Maximum characters").fill("50");
  await page
    .locator(".builder-form-canvas")
    .getByRole("button", { name: /^Number Number 0/ })
    .click();
  await page.getByLabel("Minimum value").fill("18");
  await page.getByLabel("Maximum value").fill("99");
  await page
    .locator(".builder-form-canvas .builder-field-preview")
    .filter({ hasText: "Multiple choice" })
    .click();
  await page.getByLabel("Required field").check();
  await page.getByLabel("Maximum selections").fill("1");
  await page
    .locator(".event-builder")
    .screenshot({
      path: `${output}/desktop-form-builder.png`,
      animations: "disabled",
      style:
        ".app-nav,.builder-toast,nextjs-portal { visibility:hidden!important }",
    });
  const createResponse = page.waitForResponse(
    (response) =>
      response.url().endsWith("/api/events") &&
      response.request().method() === "POST",
  );
  await page.getByRole("button", { name: /Save event/ }).click();
  expect((await createResponse).status()).toBe(201);
  await expect(
    page.getByRole("heading", { name: "Shape your event." }),
  ).toBeVisible();
  await expect(page).not.toHaveURL(/\/events\/new$/);
  const eventId = page.url().split("/").at(-1)!;
  await page.getByRole("button", { name: "Publish event" }).click();
  await expect(page.locator(".status-notice")).toContainText(
    "Your event is live",
  );

  await page.goto(`/events/${eventId}/preview`);
  await expect(page.locator("[data-landing-template]")).toHaveAttribute(
    "data-landing-template",
    "editorial",
  );
  const previewSections = await page
    .locator(".public-section h2")
    .allTextContents();
  const previewTitle = await page.locator(".public-hero h1").textContent();
  await page.screenshot({
    path: `${output}/private-preview.png`,
    fullPage: true,
  });
  const eventResponse = await page.request.get(`/api/events/${eventId}`);
  const { event } = await eventResponse.json();
  const numberField = event.formConfig.find(
    (field: { label: string }) => field.label === "Number",
  );
  const multipleChoiceField = event.formConfig.find(
    (field: { label: string }) => field.label === "Multiple choice",
  );
  const answers: Record<string, string | number | string[]> = {};
  for (const field of event.formConfig as Array<{
    id: string;
    type: string;
    label: string;
    required: boolean;
    options: string[];
    identityRole?: string;
  }>) {
    if (!field.required && field.id !== numberField.id) continue;
    answers[field.id] =
      field.identityRole === "name"
        ? "Invalid Rule Test"
        : field.identityRole === "email" || field.type === "email"
          ? `invalid-${field.id}-${event.slug}@example.test`
          : field.id === numberField.id
            ? 17
            : field.id === multipleChoiceField.id
              ? ["Second option"]
              : field.type === "number"
                ? 36
                : field.type === "checkbox"
                  ? [field.options[0]]
                  : ["select", "radio"].includes(field.type)
                    ? field.options[0]
                    : field.type === "date"
                      ? "2027-01-15"
                      : field.type === "phone"
                        ? "+1 415 555 0199"
                        : "A valid answer";
  }
  const invalidRuleBypass = await page.request.post(
    `/api/public/events/${event.slug}/register`,
    {
      headers: { "Idempotency-Key": randomUUID() },
      data: {
        ticketId: event.tickets[0].id,
        answers,
      },
    },
  );
  expect(invalidRuleBypass.status()).toBe(400);
  expect(await invalidRuleBypass.json()).toMatchObject({
    error: "Number must be at least 18.",
  });
  await page.goto(`/event/${event.slug}`);
  await expect(page.locator("[data-landing-template]")).toHaveAttribute(
    "data-landing-template",
    "editorial",
  );
  await expect(page.locator(".public-hero h1")).toHaveText(previewTitle!);
  expect(await page.locator(".public-section h2").allTextContents()).toEqual(
    previewSections,
  );
  await expect(
    page.locator('.public-section[data-section-name="Schedule"]'),
  ).toContainText("Opening keynote");
  await expect(
    page.locator('.public-section[data-section-name="Speakers & guests"]'),
  ).toContainText("Avery North");
  await expect(
    page.locator('.public-section[data-section-name="Sponsors"]'),
  ).toContainText("Northstar");
  await expect(
    page.locator('.public-section[data-section-name="FAQs"]'),
  ).toContainText("Is the venue accessible?");
  await expect(
    page.locator('.public-section[data-section-name="Event highlights"]'),
  ).toContainText("A day for ideas");
  await expect(
    page.locator('.public-section[data-section-name="Venue details"]'),
  ).toContainText("Use the south entrance.");
  await expect(
    page.locator('.public-section[data-section-name="Contact information"]'),
  ).toContainText("hello@north.example");
  await expect(
    page.locator(
      '.public-section[data-section-name="Event gallery"] .event-gallery-item',
    ),
  ).toHaveCount(2);
  await expect(
    page.getByRole("button", {
      name: "Open image 1: Audience gathered in a bright hall",
    }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Play A short look at the gathering." }),
  ).toBeVisible();
  await page
    .getByRole("button", {
      name: "Open image 1: Audience gathered in a bright hall",
    })
    .click();
  await expect(
    page.getByRole("dialog", { name: "Event photo gallery" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Close gallery" }).click();
  await page.getByRole("button", { name: "Circular gallery" }).click();
  await expect(page.locator(".motion-gallery, .motion-gallery-fallback").first()).toBeVisible();
  await page.getByRole("button", { name: "Open photo 2" }).click();
  await expect(page.getByRole("dialog", { name: "Event photo gallery" })).toBeVisible();
  await page.keyboard.press("ArrowLeft");
  await expect(page.getByRole("dialog", { name: "Event photo gallery" })).toContainText("An evening for new ideas.");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog", { name: "Event photo gallery" })).toHaveCount(0);
  await page.getByRole("button", { name: "Flying posters" }).click();
  await expect(page.locator(".motion-gallery, .motion-gallery-fallback").first()).toBeVisible();
  await page.getByRole("button", { name: "Grid", exact: true }).click();
  await page
    .getByRole("button", { name: "Play A short look at the gathering." })
    .click();
  await expect(page.locator(".event-video-frame iframe")).toHaveAttribute(
    "src",
    "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?rel=0",
  );
  await page.setViewportSize({ width: 390, height: 844 });
  const mobileDocumentWidth = await page.evaluate(
    () => document.documentElement.scrollWidth,
  );
  const mobileViewportWidth = await page.evaluate(() => window.innerWidth);
  expect(mobileDocumentWidth).toBeLessThanOrEqual(mobileViewportWidth + 1);
  await page.screenshot({
    path: `${output}/mobile-gallery-video.png`,
    fullPage: true,
  });
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.screenshot({ path: `${output}/public-page.png`, fullPage: true });

  await page.getByLabel("Full name *").fill("Avery North");
  await page
    .getByLabel("Email address *")
    .first()
    .fill(`avery-${event.slug}@example.test`);
  await page.getByLabel("Short text").last().fill("Arrival notes");
  await page.getByLabel("Long text").fill("A few more details for the host.");
  await page
    .getByLabel("Email address *")
    .nth(1)
    .fill(`extra-${event.slug}@example.test`);
  await page.getByLabel("Phone").last().fill("+1 415 555 0199");
  await page.locator(".public-form input[type=number]").fill("17");
  await page.getByLabel("Dropdown").selectOption({ label: "First option" });
  await page
    .getByRole("group", { name: "Which session?" })
    .getByLabel("First option")
    .check();
  await page.getByLabel("Date").fill("2027-01-15");
  await page
    .getByRole("button", { name: "Complete free registration" })
    .click();
  await expect(page.locator(".public-form .error")).toContainText(
    "Number must be at least 18",
  );
  await page.locator(".public-form input[type=number]").fill("36");
  await page
    .getByRole("button", { name: "Complete free registration" })
    .click();
  await expect(page.locator(".public-form .error")).toContainText(
    "Multiple choice is required",
  );
  const multipleChoice = page.getByRole("group", { name: /Multiple choice/ });
  await multipleChoice.getByLabel("Second option").check();
  await expect(multipleChoice.getByLabel("First option")).toBeDisabled();
  const registrationResponse = page.waitForResponse(
    (response) =>
      response.url().endsWith(`/api/public/events/${event.slug}/register`) &&
      response.request().method() === "POST",
  );
  await page
    .getByRole("button", { name: "Complete free registration" })
    .click();
  const submitted = await registrationResponse;
  const submittedBody = await submitted.json();
  expect(submitted.status(), JSON.stringify(submittedBody)).toBe(201);
  await expect(page).toHaveURL(/\/confirmation\/[A-Za-z0-9_-]{43}$/, {
    timeout: 10000,
  });
  await page.goto(`/events/${eventId}/analytics`);
  await expect(page.getByRole("heading", { name: event.name })).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Daily registrations" }),
  ).toBeVisible();
  await expect(
    page.getByRole("img", { name: "Daily registrations chart" }),
  ).toBeVisible();
  const analyticsResponse = await page.request.get(
    `/api/events/${eventId}/analytics?range=all`,
  );
  const analytics = await analyticsResponse.json();
  expect(analytics.registrationsAllTime).toBe(1);
  expect(analytics.remainingSeats).toBe(analytics.capacity - 1);
  await expect(
    page
      .locator(".analytics-metrics .metric-card")
      .nth(2)
      .locator("strong span"),
  ).toHaveText(String(analytics.remainingSeats));
  await page.screenshot({
    path: `${output}/analytics-desktop.png`,
    fullPage: true,
    animations: "disabled",
    style: "nextjs-portal { visibility:hidden!important }",
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.locator(".analytics-filter")).toBeVisible();
  await page.screenshot({
    path: `${output}/analytics-mobile.png`,
    fullPage: true,
    animations: "disabled",
    style: "nextjs-portal { visibility:hidden!important }",
  });
  await page.setViewportSize({ width: 1440, height: 1000 });

  await page.goto(`/events/${eventId}`);
  await page.getByRole("tab", { name: /Registration form/ }).click();
  await page
    .locator(".builder-form-canvas")
    .getByRole("button", { name: /Which session\? Single choice/ })
    .click();
  await page.getByLabel("Question label").fill("Preferred session (updated)");
  await page.getByRole("button", { name: "Save event" }).click();
  await expect(page).toHaveURL(new RegExp(`/events/${eventId}$`));
  await page.goto(`/events/${eventId}/participants`);
  await expect(page.locator(".participant-table tbody tr")).toHaveCount(1);
  await page
    .locator(".participant-table tbody tr")
    .first()
    .getByRole("button", { name: "View details" })
    .click();
  await expect(
    page.getByText("Which session?:", { exact: false }),
  ).toBeVisible();
  await expect(
    page.getByText("Preferred session (updated)", { exact: false }),
  ).toHaveCount(0);
});

test("builder panels remain usable at mobile width and reorder by keyboard controls", async ({
  page,
}) => {
  await organizer(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/events/new");
  await page
    .getByPlaceholder("e.g. Night in bloom")
    .fill("Mobile Studio Gathering");
  await expect(page.getByRole("tab", { name: "canvas" })).toBeVisible();
  await expect(page.getByRole("tab", { name: "canvas" })).toHaveAttribute(
    "aria-selected",
    "true",
  );
  await page.getByRole("tab", { name: "structure" }).click();
  await expect(page.locator(".builder-grid .builder-structure")).toBeVisible();
  const first = await page
    .locator(".builder-section-row")
    .first()
    .textContent();
  await page.getByRole("button", { name: "Move About the event down" }).click();
  expect(
    await page.locator(".builder-section-row").nth(1).textContent(),
  ).toContain(first!.match(/About the event/)?.[0]);
  await page.getByRole("tab", { name: "properties" }).click();
  await expect(page.getByLabel("Section title")).toBeVisible();
  await page
    .locator(".event-builder")
    .screenshot({
      path: `${output}/mobile-builder-inspector.png`,
      animations: "disabled",
      style:
        ".app-nav,.builder-toast,nextjs-portal { visibility:hidden!important }",
    });
});
