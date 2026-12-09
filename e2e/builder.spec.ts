import { expect, test, type Page } from "@playwright/test";
import { mkdir } from "node:fs/promises";

const output = "outputs/eventra-builder-review";

async function organizer(page: Page) {
  const suffix = `builder-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const email = `organizer-${suffix}@example.test`;
  const response = await page.request.post("/api/auth/register", {
    data: { name: "North Studio", email, phone: "+1 415 555 0100", password: "eventra-builder-test-2026" },
  });
  expect(response.status()).toBe(201);
  return { suffix, email };
}

test("page and form builders preserve drafts, history, templates, and shared preview rendering", async ({ page }) => {
  test.setTimeout(90000);
  page.setDefaultTimeout(8000);
  await mkdir(output, { recursive: true });
  await organizer(page);
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto("/events/new");
  await expect(page.getByRole("heading", { name: "Start with the details." })).toBeVisible();
  await expect(page.locator('input[type="datetime-local"]').first()).not.toHaveValue("");
  await expect(page.locator('input[type="datetime-local"]').nth(1)).not.toHaveValue("");
  await page.getByPlaceholder("e.g. Night in bloom").fill("The Field Notes Assembly");
  await page.getByRole("tab", { name: "Page design" }).click();

  const sectionNames = ["About the event", "Schedule", "Speakers & guests", "Sponsors", "Venue details", "FAQs", "Contact information"];
  for (const name of sectionNames) await expect(page.locator(".builder-preview-well").getByRole("heading", { name, exact: true })).toBeVisible();
  await expect(page.locator(".builder-preview-well [data-landing-template]")).toHaveAttribute("data-landing-template", "editorial");
  for (const template of ["poster", "minimal", "editorial"]) {
    await page.getByRole("radio", { name: new RegExp(template, "i") }).click();
    await expect(page.locator(".builder-preview-well [data-landing-template]")).toHaveAttribute("data-landing-template", template);
  }
  await page.getByLabel("Heading font").selectOption("Space Grotesk Variable");
  await page.getByLabel("Body font").selectOption("DM Sans Variable");
  await expect(page.locator(".builder-preview-well [data-landing-template]")).toHaveCSS("--display", /Space Grotesk Variable/);
  await page.locator(".event-builder").screenshot({ path: `${output}/desktop-page-builder.png`, animations: "disabled", style: ".app-nav,.builder-toast,nextjs-portal { visibility:hidden!important }" });

  await page.getByRole("button", { name: "Tablet viewport" }).click();
  await expect(page.getByRole("button", { name: "Tablet viewport" })).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "Mobile viewport" }).click();
  await expect(page.locator(".builder-preview-well")).toHaveClass(/builder-device-mobile/);
  await page.locator(".event-builder").screenshot({ path: `${output}/mobile-page-builder.png`, animations: "disabled", style: ".app-nav,.builder-toast,nextjs-portal { visibility:hidden!important }" });
  await page.getByRole("button", { name: "Desktop viewport" }).click();

  await page.locator(".builder-section-select").filter({ hasText: "Schedule" }).click();
  await page.getByLabel("Content").fill("Doors at six. First conversation at seven.");
  await expect(page.locator(".builder-preview-well")).toContainText("Doors at six. First conversation at seven.");
  await page.locator(".builder-add-menu summary").click();
  await page.getByRole("button", { name: "Custom text section" }).click();
  await expect(page.locator(".builder-section-row").filter({ hasText: "New section" })).toHaveCount(1);
  await page.getByRole("button", { name: "Remove section" }).click();
  await expect(page.locator(".builder-section-row").filter({ hasText: "New section" })).toHaveCount(0);
  await page.getByRole("button", { name: "Undo last change" }).click();
  await expect(page.locator(".builder-section-row").filter({ hasText: "New section" })).toHaveCount(1);
  await page.getByRole("button", { name: "Redo last change" }).click();
  await expect(page.locator(".builder-section-row").filter({ hasText: "New section" })).toHaveCount(0);
  const beforeOrder = await page.locator(".builder-section-row").allTextContents();
  await page.locator(".builder-section-row").first().dragTo(page.locator(".builder-section-row").last());
  expect(await page.locator(".builder-section-row").allTextContents()).not.toEqual(beforeOrder);
  await page.getByRole("button", { name: "Undo last change" }).click();
  await expect.poll(() => page.locator(".builder-section-row").allTextContents()).toEqual(beforeOrder);
  await page.getByRole("button", { name: "Move About the event down" }).click();
  expect(await page.locator(".builder-section-row").allTextContents()).not.toEqual(beforeOrder);
  await page.getByRole("button", { name: "Undo last change" }).click();
  await expect.poll(() => page.locator(".builder-section-row").allTextContents()).toEqual(beforeOrder);

  await expect(page.locator(".builder-save-state")).toContainText("Local draft saved", { timeout: 5000 });
  await page.reload();
  await expect(page.getByRole("heading", { name: "The Field Notes Assembly" })).toBeVisible();
  await expect(page.getByLabel("Heading font")).toHaveValue("Space Grotesk Variable");
  await page.locator(".builder-section-select").filter({ hasText: "Schedule" }).click();
  await expect(page.getByLabel("Content")).toHaveValue("Doors at six. First conversation at seven.");

  await page.getByRole("tab", { name: /Registration form/ }).click();
  const palette = ["Short text", "Long text", "Email", "Phone", "Number", "Dropdown", "Single choice", "Multiple choice", "Date"];
  for (const label of palette) await page.locator(".builder-field-palette button").filter({ hasText: label }).click();
  for (const label of palette) await expect(page.locator(".builder-form-canvas")).toContainText(label);
  await expect(page.locator(".builder-form-canvas .builder-field-preview")).toHaveCount(12);
  const fieldOrder = await page.locator(".builder-form-list .builder-field-preview").allTextContents();
  await page.getByRole("button", { name: "Move Full name down" }).click();
  expect(await page.locator(".builder-form-list .builder-field-preview").allTextContents()).not.toEqual(fieldOrder);
  await page.getByRole("button", { name: "Undo last change" }).click();
  await expect.poll(() => page.locator(".builder-form-list .builder-field-preview").allTextContents()).toEqual(fieldOrder);
  await page.locator(".builder-form-canvas .builder-field-preview").filter({ hasText: "Single choice" }).click();
  await page.getByLabel(/Response options/).fill("");
  await expect(page.locator(".builder-validation")).toContainText("Add at least one option");
  await expect(page.getByRole("button", { name: /Save event/ })).toBeDisabled();
  await page.getByRole("button", { name: "Undo last change" }).click();
  await expect(page.locator(".builder-validation")).toHaveCount(0);

  await page.getByLabel("Question label").fill("Which session?");
  await page.locator(".builder-form-canvas .builder-field-preview").filter({ hasText: "Multiple choice" }).click();
  await page.getByLabel("Required field").check();
  await page.locator(".event-builder").screenshot({ path: `${output}/desktop-form-builder.png`, animations: "disabled", style: ".app-nav,.builder-toast,nextjs-portal { visibility:hidden!important }" });
  const createResponse = page.waitForResponse((response) =>
    response.url().endsWith("/api/events") && response.request().method() === "POST",
  );
  await page.getByRole("button", { name: /Save event/ }).click();
  expect((await createResponse).status()).toBe(201);
  await expect(page.getByRole("heading", { name: "Shape your event." })).toBeVisible();
  await expect(page).not.toHaveURL(/\/events\/new$/);
  const eventId = page.url().split("/").at(-1)!;
  await page.getByRole("button", { name: "Publish event" }).click();
  await expect(page.locator(".status-notice")).toContainText("Your event is live");

  await page.goto(`/events/${eventId}/preview`);
  await expect(page.locator("[data-landing-template]")).toHaveAttribute("data-landing-template", "editorial");
  const previewSections = await page.locator(".public-section h2").allTextContents();
  const previewTitle = await page.locator(".public-hero h1").textContent();
  await page.screenshot({ path: `${output}/private-preview.png`, fullPage: true });
  const eventResponse = await page.request.get(`/api/events/${eventId}`);
  const { event } = await eventResponse.json();
  await page.goto(`/event/${event.slug}`);
  await expect(page.locator("[data-landing-template]")).toHaveAttribute("data-landing-template", "editorial");
  await expect(page.locator(".public-hero h1")).toHaveText(previewTitle!);
  expect(await page.locator(".public-section h2").allTextContents()).toEqual(previewSections);
  await page.screenshot({ path: `${output}/public-page.png`, fullPage: true });

  await page.getByLabel("Full name *").fill("Avery North");
  await page.getByLabel("Email address *").first().fill(`avery-${event.slug}@example.test`);
  await page.getByLabel("Short text").last().fill("Arrival notes");
  await page.getByLabel("Long text").fill("A few more details for the host.");
  await page.getByLabel("Email address *").nth(1).fill(`extra-${event.slug}@example.test`);
  await page.getByLabel("Phone").last().fill("+1 415 555 0199");
  await page.locator(".public-form input[type=number]").fill("3");
  await page.getByLabel("Dropdown").selectOption({ label: "First option" });
  await page.getByRole("group", { name: "Which session?" }).getByLabel("First option").check();
  await page.getByLabel("Date").fill("2027-01-15");
  await page.getByRole("button", { name: "Complete free registration" }).click();
  await expect(page.locator(".public-form .error")).toContainText("Multiple choice is required");
  await page.getByRole("group", { name: /Multiple choice/ }).getByLabel("Second option").check();
  await page.getByRole("button", { name: "Complete free registration" }).click();
  await expect(page).toHaveURL(/\/confirmation\/EV-/);

  await page.goto(`/events/${eventId}`);
  await page.getByRole("tab", { name: /Registration form/ }).click();
  await page.locator(".builder-form-canvas").getByRole("button", { name: /Which session\? Single choice/ }).click();
  await page.getByLabel("Question label").fill("Preferred session (updated)");
  await page.getByRole("button", { name: "Save event" }).click();
  await expect(page).toHaveURL(new RegExp(`/events/${eventId}$`));
  await page.goto(`/events/${eventId}/participants`);
  await expect(page.locator(".participant-table tbody tr")).toHaveCount(1);
  await page.locator(".participant-table tbody tr").first().locator("summary").click();
  await expect(page.getByText("Which session?:", { exact: false })).toBeVisible();
  await expect(page.getByText("Preferred session (updated)", { exact: false })).toHaveCount(0);
});

test("builder panels remain usable at mobile width and reorder by keyboard controls", async ({ page }) => {
  await organizer(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/events/new");
  await page.getByPlaceholder("e.g. Night in bloom").fill("Mobile Studio Gathering");
  await expect(page.getByRole("tab", { name: "canvas" })).toBeVisible();
  await expect(page.getByRole("tab", { name: "canvas" })).toHaveAttribute("aria-selected", "true");
  await page.getByRole("tab", { name: "structure" }).click();
  await expect(page.locator(".builder-grid .builder-structure")).toBeVisible();
  const first = await page.locator(".builder-section-row").first().textContent();
  await page.getByRole("button", { name: "Move About the event down" }).click();
  expect(await page.locator(".builder-section-row").nth(1).textContent()).toContain(first!.match(/About the event/)?.[0]);
  await page.getByRole("tab", { name: "properties" }).click();
  await expect(page.getByLabel("Section title")).toBeVisible();
  await page.locator(".event-builder").screenshot({ path: `${output}/mobile-builder-inspector.png`, animations: "disabled", style: ".app-nav,.builder-toast,nextjs-portal { visibility:hidden!important }" });
});
