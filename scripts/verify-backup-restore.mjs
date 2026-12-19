import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { randomUUID, createHash } from "node:crypto";
import { constants, copyFile, readFile, unlink } from "node:fs/promises";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { assertUniqueTestDatabase, backupSQLite, createEmptyTestDatabase, root } from "./database-safety.mjs";

// Every database is newly named. No shared development or production database is opened.
const prefix = "eventra-restore-drill-";
const sourceUrl = `file:./${prefix}${randomUUID()}.db`;
const restoredUrl = `file:./${prefix}${randomUUID()}.db`;
const sourcePath = await createEmptyTestDatabase(sourceUrl, prefix);
const restoredPath = assertUniqueTestDatabase(restoredUrl, prefix);
let backupPath;
try {
  execFileSync(process.execPath, [
    path.join(root, "node_modules", "prisma", "build", "index.js"),
    "migrate", "deploy", "--schema", "prisma/schema.prisma",
  ], { cwd: root, env: { ...process.env, DATABASE_URL: sourceUrl }, stdio: "pipe" });
  const source = new DatabaseSync(sourcePath);
  try {
    source.prepare('INSERT INTO "Organization" ("id","name","email","phone","passwordHash") VALUES (?,?,?,?,?)')
      .run("restore-fixture", "Restore fixture", "restore@example.test", "00000000", "not-a-login");
    assert.equal(source.prepare('SELECT COUNT(*) AS n FROM "Organization"').get().n, 1);
  } finally { source.close(); }
  backupPath = await backupSQLite(sourcePath);
  assert.ok(backupPath);
  await copyFile(backupPath, restoredPath, constants.COPYFILE_EXCL);
  const restored = new DatabaseSync(restoredPath, { readOnly: true });
  try {
    assert.equal(restored.prepare("PRAGMA integrity_check").get().integrity_check, "ok");
    assert.deepEqual(restored.prepare("PRAGMA foreign_key_check").all(), []);
    assert.equal(restored.prepare('SELECT email FROM "Organization" WHERE id = ?').get("restore-fixture").email, "restore@example.test");
    assert.ok(restored.prepare('SELECT COUNT(*) AS n FROM "_prisma_migrations" WHERE finished_at IS NOT NULL').get().n > 0);
  } finally { restored.close(); }
  const digest = createHash("sha256").update(await readFile(restoredPath)).digest("hex");
  console.info(`Isolated backup and restore passed (SHA-256 ${digest}).`);
} finally {
  // Only remove the two unique database paths created by this drill.
  await unlink(sourcePath).catch(() => {});
  await unlink(restoredPath).catch(() => {});
}
