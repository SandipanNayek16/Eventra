import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { closeSync, existsSync, openSync } from "node:fs";
import bcrypt from "bcryptjs";
import { PrismaClient } from "@prisma/client";
import { assertAllowedDatabase, backupSQLite } from "./database-safety.mjs";

if (process.env.NODE_ENV === "production") {
  throw new Error("The reviewer demo seed is disabled in production.");
}

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const databaseUrl = "file:./demo.db";
const demoDatabasePath = assertAllowedDatabase(databaseUrl, ["demo.db"]);
if (!existsSync(demoDatabasePath)) closeSync(openSync(demoDatabasePath, "wx"));
await backupSQLite(demoDatabasePath);
execFileSync(
  process.execPath,
  [path.join(root, "node_modules", "prisma", "build", "index.js"), "db", "push", "--schema", "prisma/schema.prisma", "--skip-generate"],
  {
    cwd: root,
    stdio: "inherit",
    env: { ...process.env, DATABASE_URL: databaseUrl },
  },
);

process.env.DATABASE_URL = databaseUrl;
const db = new PrismaClient();
const demoPassword = "Eventra-Demo-Only-2026!";
const passwordHash = await bcrypt.hash(demoPassword, 12);

const organizers = [
  {
    key: "northstar",
    name: "Northstar Culture Lab",
    email: "reviewer@eventra.demo",
    phone: "+91 98765 43210",
    description: "Independent producers creating thoughtful gatherings for design, music and the city.",
  },
  {
    key: "fieldnotes",
    name: "Fieldnotes Society",
    email: "second@eventra.demo",
    phone: "+91 98765 43211",
    description: "A separate fictional organization used to review tenant boundaries.",
  },
];

const organizationByKey = new Map();
for (const organization of organizers) {
  const record = await db.organization.upsert({
    where: { email: organization.email },
    create: {
      name: organization.name,
      email: organization.email,
      phone: organization.phone,
      description: organization.description,
      passwordHash,
    },
    update: {
      name: organization.name,
      phone: organization.phone,
      description: organization.description,
      passwordHash,
    },
    select: { id: true },
  });
  organizationByKey.set(organization.key, record.id);
}

const nameField = {
  id: "attendee-name",
  label: "Full name",
  type: "text",
  required: true,
  options: [],
  identityRole: "name",
};
const emailField = {
  id: "attendee-email",
  label: "Email address",
  type: "email",
  required: true,
  options: [],
  identityRole: "email",
};
const formConfig = [
  nameField,
  emailField,
  {
    id: "interests",
    label: "What are you curious about?",
    type: "checkbox",
    required: false,
    options: ["Design", "Music", "Food"],
    identityRole: "none",
  },
];

function publicPresentation(event, organizationName, tickets) {
  return {
    name: event.name,
    description: event.description,
    category: event.category,
    venue: event.venue,
    mode: event.mode,
    organizerName: event.organizerName,
    organizerEmail: event.organizerEmail,
    organizerPhone: event.organizerPhone,
    organizationName,
    organizationLogoUrl: null,
    startsAt: event.startsAt.toISOString(),
    endsAt: event.endsAt.toISOString(),
    timeZone: event.timeZone,
    registrationOpens: null,
    registrationCloses: null,
    bannerUrl: null,
    logoUrl: null,
    themeColor: event.themeColor,
    pageConfig: event.pageConfig,
    formConfig,
    tickets: tickets.map(({ id, name }) => ({ id, name })),
  };
}

async function ensureEvent({
  orgKey,
  slug,
  name,
  template,
  offsetDays,
  published,
  venue,
  tickets: ticketSpecs,
}) {
  const organizationId = organizationByKey.get(orgKey);
  const organization = await db.organization.findUniqueOrThrow({
    where: { id: organizationId },
    select: { name: true, email: true },
  });
  const startsAt = new Date(Date.now() + offsetDays * 86_400_000);
  const endsAt = new Date(startsAt.getTime() + 3 * 60 * 60_000);
  const pageConfig = {
    template,
    headline: name,
    highlights: ["A room for good ideas", "Made for being there"],
    sections: ["About the event", "The gathering", "Venue details", "FAQs"],
    content: {
      "About the event": "A considered afternoon of conversation, culture and shared discovery.",
      "The gathering": "Short talks, open studios and time to meet the people shaping the work.",
      "Venue details": venue,
      FAQs: "Doors open thirty minutes before the first session. All passes are complimentary.",
    },
    headingFont: template === "poster" ? "Space Grotesk Variable" : "Playfair Display",
    bodyFont: "Manrope Variable",
    headingWeight: "500",
    bodyWeight: "400",
  };
  const eventData = {
    organizationId,
    name,
    slug,
    description: "A fictional reviewer event with a complete public page, form and ticket setup.",
    category: "Arts & culture",
    venue,
    mode: "In person",
    organizerName: organization.name,
    organizerEmail: organization.email,
    organizerPhone: "+91 98765 43210",
    startsAt,
    endsAt,
    timeZone: "Asia/Kolkata",
    capacity: ticketSpecs.reduce((sum, ticket) => sum + ticket.capacity, 0),
    bannerUrl: null,
    logoUrl: null,
    themeColor: template === "poster" ? "#ef6b4a" : "#b8fc68",
    pageConfig,
    formConfig,
    isPublished: published,
    publishedRevision: published ? 1 : null,
    publishedFormVersion: published ? 1 : 0,
    publishedPageConfig: published ? pageConfig : undefined,
    publishedFormConfig: published ? formConfig : undefined,
  };
  const event = await db.event.upsert({
    where: { slug },
    create: eventData,
    update: eventData,
  });

  const tickets = [];
  for (const ticketSpec of ticketSpecs) {
    const existing = await db.ticketCategory.findFirst({
      where: { eventId: event.id, name: ticketSpec.name },
    });
    const ticket = existing
      ? await db.ticketCategory.update({
          where: { id: existing.id },
          data: { capacity: ticketSpec.capacity },
        })
      : await db.ticketCategory.create({
          data: { eventId: event.id, name: ticketSpec.name, capacity: ticketSpec.capacity },
        });
    tickets.push(ticket);
  }

  if (published) {
    await db.event.update({
      where: { id: event.id },
      data: {
        publishedEventConfig: publicPresentation(event, organization.name, tickets),
        publishedFormVersion: 1,
      },
    });
  }
  return { event, tickets };
}

const entries = [
  {
    orgKey: "northstar",
    slug: "northstar-design-weekend-demo",
    name: "Northstar Design Weekend",
    template: "poster",
    offsetDays: 18,
    published: true,
    venue: "The Loom, Mumbai",
    tickets: [
      { name: "Studio pass", capacity: 45 },
      { name: "Community pass", capacity: 55 },
    ],
  },
  {
    orgKey: "northstar",
    slug: "northstar-listening-room-demo",
    name: "The Listening Room",
    template: "minimal",
    offsetDays: -24,
    published: true,
    venue: "Blue Room, Pune",
    tickets: [{ name: "General entry", capacity: 60 }],
  },
  {
    orgKey: "northstar",
    slug: "northstar-field-notes-draft-demo",
    name: "Field Notes: Draft Edition",
    template: "editorial",
    offsetDays: 34,
    published: false,
    venue: "Aundh Arts House, Pune",
    tickets: [{ name: "Early access", capacity: 35 }],
  },
  {
    orgKey: "fieldnotes",
    slug: "fieldnotes-city-table-demo",
    name: "The City Table",
    template: "editorial",
    offsetDays: 12,
    published: true,
    venue: "Common Ground, Mumbai",
    tickets: [{ name: "Table seat", capacity: 24 }],
  },
];

const seededEvents = [];
for (const entry of entries) seededEvents.push(await ensureEvent(entry));

const samples = [
  { eventIndex: 0, ticketIndex: 0, name: "Maya Fernandes", email: "maya.fernandes@example.test", interests: ["Design", "Food"] },
  { eventIndex: 0, ticketIndex: 1, name: "Rohan Mehta", email: "rohan.mehta@example.test", interests: ["Music"] },
  { eventIndex: 0, ticketIndex: 1, name: "Anika Rao", email: "anika.rao@example.test", interests: ["Design"] },
  { eventIndex: 1, ticketIndex: 0, name: "Kabir Shah", email: "kabir.shah@example.test", interests: ["Music", "Food"] },
  { eventIndex: 1, ticketIndex: 0, name: "Ira Kulkarni", email: "ira.kulkarni@example.test", interests: ["Design"] },
  { eventIndex: 3, ticketIndex: 0, name: "Neel D'Souza", email: "neel.dsouza@example.test", interests: ["Food"] },
];

for (const sample of samples) {
  const { event, tickets } = seededEvents[sample.eventIndex];
  if (!event.isPublished) continue;
  const ticket = tickets[sample.ticketIndex];
  const presentation = publicPresentation(
    event,
    organizers.find((organization) => organization.key === entries[sample.eventIndex].orgKey).name,
    tickets,
  );
  const existing = await db.registration.findUnique({
    where: { eventId_email: { eventId: event.id, email: sample.email } },
    select: { id: true },
  });
  if (existing) continue;
  await db.registration.create({
    data: {
      publicId: `EV-${randomUUID().toUpperCase()}`,
      eventId: event.id,
      ticketId: ticket.id,
      fullName: sample.name,
      email: sample.email,
      phone: "+91 90000 10000",
      formSnapshot: formConfig,
      presentationSnapshot: {
        eventName: event.name,
        eventSlug: event.slug,
        publishedRevision: 1,
        startsAt: presentation.startsAt,
        endsAt: presentation.endsAt,
        timeZone: presentation.timeZone,
        venue: presentation.venue,
        bannerUrl: null,
        organizerName: presentation.organizerName,
        organizerEmail: presentation.organizerEmail,
        organizerPhone: presentation.organizerPhone,
        ticketName: ticket.name,
      },
      emailStatus: "skipped",
      createdAt: new Date(Date.now() - (samples.length - samples.indexOf(sample)) * 3_600_000),
      answers: {
        create: [
          { fieldId: nameField.id, label: nameField.label, value: sample.name, valueJson: sample.name },
          { fieldId: emailField.id, label: emailField.label, value: sample.email, valueJson: sample.email },
          { fieldId: "interests", label: "What are you curious about?", value: sample.interests.join(", "), valueJson: sample.interests },
        ],
      },
    },
  });
}

for (const { event } of seededEvents) {
  const count = await db.registration.count({ where: { eventId: event.id } });
  await db.event.update({ where: { id: event.id }, data: { registrationsCount: count } });
  const tickets = await db.ticketCategory.findMany({ where: { eventId: event.id } });
  for (const ticket of tickets) {
    const sold = await db.registration.count({ where: { eventId: event.id, ticketId: ticket.id } });
    await db.ticketCategory.update({ where: { id: ticket.id }, data: { sold } });
  }
}

await db.$disconnect();
console.log("Demo data is ready in prisma/demo.db. This command never writes to dev.db.");
console.log(`Reviewer login: reviewer@eventra.demo / ${demoPassword}`);
console.log(`Tenant isolation login: second@eventra.demo / ${demoPassword}`);
console.log("Demo events: /event/northstar-design-weekend-demo, /event/northstar-listening-room-demo, /event/fieldnotes-city-table-demo");
