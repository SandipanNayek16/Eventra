import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { createEmptyTestDatabase, root } from "./database-safety.mjs";

const migrationRoot = path.join(root, "prisma", "migrations");
const migrationDirectories = (await readdir(migrationRoot, { withFileTypes: true }))
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name)
  .sort();
assert.equal(migrationDirectories.length, 11, "Expected the original nine migrations plus additive media and private ticket-token migrations.");
const databaseUrl = `file:./eventra-migration-${randomUUID()}.db`;
const databasePath = await createEmptyTestDatabase(databaseUrl, "eventra-migration-");
const database = new DatabaseSync(databasePath);

try {
  const readMigration = async (directory) =>
    readFile(path.join(migrationRoot, directory, "migration.sql"), "utf8");
  database.exec(await readMigration(migrationDirectories[0]));

  const start = "2027-04-12T16:00:00.000Z";
  const end = "2027-04-12T18:00:00.000Z";
  const open = "2027-01-01T00:00:00.000Z";
  const close = "2027-04-12T15:00:00.000Z";
  const page = JSON.stringify({ template: "editorial", headline: "Historical event" });
  const form = JSON.stringify([
    { id: "name", label: "Full name", type: "text", required: true, options: [] },
    { id: "email", label: "Email", type: "email", required: true, options: [] },
  ]);
  database.prepare(`INSERT INTO Organization (id,name,email,phone,passwordHash,createdAt) VALUES (?,?,?,?,?,?)`)
    .run("org-historical", "Historical Org", "history@example.test", "00000000", "not-a-login", start);
  database.prepare(`INSERT INTO Event (
    id, organizationId, name, slug, description, category, venue, mode, organizerName, organizerEmail, organizerPhone,
    startsAt, endsAt, registrationOpens, registrationCloses, themeColor, pageConfig, formConfig, capacity,
    registrationsCount, isPublished, isClosed, isCancelled, createdAt, updatedAt
  ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).run(
    "event-historical", "org-historical", "Historical Conference", "historical-conference", "Stored event", "Conference", "Hall A", "In person", "Historical Org", "history@example.test", "00000000",
    start, end, open, close, "#b8fc68", page, form, 10, 1, 1, 0, 0, start, start,
  );
  database.prepare(`INSERT INTO Event (
    id, organizationId, name, slug, startsAt, endsAt, themeColor, pageConfig, formConfig, capacity,
    isPublished, isClosed, isCancelled, createdAt, updatedAt
  ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).run(
    "event-draft", "org-historical", "Unpublished Draft", "historical-draft", start, end, "#b8fc68", page, form, 10, 0, 0, 0, start, start,
  );
  database.prepare(`INSERT INTO TicketCategory (id,eventId,name,capacity,sold,createdAt) VALUES (?,?,?,?,?,?)`)
    .run("ticket-historical", "event-historical", "General", 10, 1, start);
  database.prepare(`INSERT INTO Registration (id,publicId,eventId,ticketId,fullName,email,phone,formSnapshot,createdAt) VALUES (?,?,?,?,?,?,?,?,?)`)
    .run("registration-historical", "EV-HISTORICAL", "event-historical", "ticket-historical", "Ada Lovelace", "ada@example.test", "00000000", form, start);
  database.prepare(`INSERT INTO RegistrationAnswer (id,registrationId,fieldId,label,value) VALUES (?,?,?,?,?)`)
    .run("answer-historical", "registration-historical", "role", "Role", "Designer");

  for (const migration of migrationDirectories.slice(1)) {
    database.exec(await readMigration(migration));
    if (migration.startsWith("20261209010000")) {
      database.prepare(`UPDATE Registration SET emailStatus='sent', emailAttemptCount=1, emailProviderMessageId='legacy-provider-id' WHERE id=?`)
        .run("registration-historical");
    }
  }

  const orgs = database.prepare(`SELECT COUNT(*) AS count FROM Organization`).get();
  const registrations = database.prepare(`SELECT COUNT(*) AS count FROM Registration`).get();
  const answers = database.prepare(`SELECT COUNT(*) AS count FROM RegistrationAnswer`).get();
  const published = database.prepare(`SELECT publishedEventConfig FROM Event WHERE id='event-historical'`).get();
  const draft = database.prepare(`SELECT publishedEventConfig FROM Event WHERE id='event-draft'`).get();
  const eventConfig = JSON.parse(published.publishedEventConfig);
  const registration = database.prepare(`SELECT emailStatus, emailProviderMessageId, presentationSnapshot, confirmationToken, verificationToken, ticketDownloadToken FROM Registration WHERE id='registration-historical'`).get();
  const ticket = database.prepare(`SELECT sold FROM TicketCategory WHERE id='ticket-historical'`).get();
  const answer = database.prepare(`SELECT value FROM RegistrationAnswer WHERE id='answer-historical'`).get();
  const integrity = database.prepare("PRAGMA quick_check").get();

  assert.equal(orgs.count, 1);
  assert.equal(registrations.count, 1);
  assert.equal(answers.count, 1);
  assert.equal(eventConfig.startsAt, start);
  assert.equal(eventConfig.endsAt, end);
  assert.equal(eventConfig.registrationOpens, open);
  assert.equal(eventConfig.registrationCloses, close);
  assert.equal(eventConfig.tickets[0].id, "ticket-historical");
  assert.equal(eventConfig.pageConfig.template, "editorial");
  assert.equal(eventConfig.formConfig.length, 2);
  assert.equal(draft.publishedEventConfig, null);
  assert.equal(registration.emailStatus, "accepted");
  assert.equal(registration.emailProviderMessageId, "legacy-provider-id");
  assert.equal(registration.presentationSnapshot, null);
  assert.equal(registration.confirmationToken, null, "Historical confirmation credentials remain absent until a secure recovery path rotates them.");
  assert.equal(registration.verificationToken, null, "Historical QR credentials remain absent until safely rotated.");
  assert.equal(registration.ticketDownloadToken, null, "Historical downloads receive a distinct token on authorized access.");
  assert.equal(ticket.sold, 1);
  assert.equal(answer.value, "Designer");
  assert.equal(integrity.quick_check, "ok");
  for (const value of [eventConfig.startsAt, eventConfig.endsAt, eventConfig.registrationOpens, eventConfig.registrationCloses])
    assert.equal(new Date(value).toISOString(), value, "Historical timestamp must remain an ISO UTC value.");

  console.info(`Historical SQLite migration fixture passed: ${migrationDirectories.length} migrations applied to populated ${databasePath}.`);
  console.info("Verified organization, published and draft events, UTC snapshots, ticket counts, registration answers, and legacy email status.");
} finally {
  database.close();
}

const prismaDatabaseUrl = `file:./eventra-migration-empty-${randomUUID()}.db`;
const prismaDatabasePath = await createEmptyTestDatabase(prismaDatabaseUrl, "eventra-migration-empty-");
execFileSync(
  process.execPath,
  [path.join(root, "node_modules", "prisma", "build", "index.js"), "migrate", "deploy", "--schema", "prisma/schema.prisma"],
  {
    cwd: root,
    stdio: "inherit",
    env: { ...process.env, DATABASE_URL: prismaDatabaseUrl },
  },
);
execFileSync(
  process.execPath,
  [path.join(root, "node_modules", "prisma", "build", "index.js"), "migrate", "status", "--schema", "prisma/schema.prisma"],
  {
    cwd: root,
    stdio: "inherit",
    env: { ...process.env, DATABASE_URL: prismaDatabaseUrl },
  },
);
console.info(`Prisma migrate deploy and status passed on the isolated fresh database ${prismaDatabasePath}.`);
