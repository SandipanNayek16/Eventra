import { createHash, randomUUID } from "node:crypto";
import { mkdir, readFile, stat, writeFile } from "node:fs/promises";
import { backup as sqliteBackup, DatabaseSync } from "node:sqlite";
import { existsSync, lstatSync, realpathSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
export const prismaRoot = path.join(root, "prisma");

export function resolveSQLiteUrl(databaseUrl) {
  if (!databaseUrl?.startsWith("file:"))
    throw new Error("Database safety guard: only explicitly identified SQLite file URLs are allowed.");
  const rawPath = decodeURIComponent(databaseUrl.slice(5).split("?")[0]);
  if (!rawPath || rawPath.includes("\0"))
    throw new Error("Database safety guard: DATABASE_URL does not name a file.");
  const absolutePath = path.isAbsolute(rawPath)
    ? path.resolve(rawPath)
    : path.resolve(prismaRoot, rawPath);
  if (!absolutePath.startsWith(`${prismaRoot}${path.sep}`))
    throw new Error("Database safety guard: database path must stay under prisma/.");
  if (existsSync(absolutePath)) {
    const info = lstatSync(absolutePath);
    if (info.isSymbolicLink())
      throw new Error("Database safety guard: symbolic-link database targets are refused.");
    if (!realpathSync(absolutePath).startsWith(`${realpathSync(prismaRoot)}${path.sep}`))
      throw new Error("Database safety guard: resolved database path must stay under prisma/.");
  }
  return absolutePath;
}

export function assertAllowedDatabase(databaseUrl, names) {
  const absolutePath = resolveSQLiteUrl(databaseUrl);
  if (!names.includes(path.basename(absolutePath)))
    throw new Error(`Database safety guard: refused unapproved database target ${absolutePath}.`);
  return absolutePath;
}

export function assertUniqueTestDatabase(databaseUrl, prefix) {
  const absolutePath = resolveSQLiteUrl(databaseUrl);
  const name = path.basename(absolutePath);
  if (!new RegExp(`^${prefix}[a-f0-9-]{36}\\.db$`).test(name))
    throw new Error(`Test safety guard: expected a unique ${prefix}<uuid>.db target.`);
  return absolutePath;
}

export async function createEmptyTestDatabase(databaseUrl, prefix) {
  const absolutePath = assertUniqueTestDatabase(databaseUrl, prefix);
  await writeFile(absolutePath, Buffer.alloc(0), { flag: "wx" });
  return absolutePath;
}

export async function backupSQLite(absolutePath) {
  const info = await stat(absolutePath).catch(() => null);
  if (!info || info.size === 0) return null;
  const backupDir = path.join(root, "work", "db-backups");
  await mkdir(backupDir, { recursive: true });
  const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
  const backupPath = path.join(
    backupDir,
    `${path.basename(absolutePath)}.${timestamp}.${randomUUID()}.sqlite`,
  );
  const source = new DatabaseSync(absolutePath);
  try {
    await sqliteBackup(source, backupPath);
  } finally {
    source.close();
  }
  const backup = await readFile(backupPath);
  const hash = (bytes) => createHash("sha256").update(bytes).digest("hex");
  const readonly = new DatabaseSync(backupPath, { readOnly: true });
  try {
    const result = readonly.prepare("PRAGMA quick_check").get();
    if (result?.quick_check !== "ok")
      throw new Error("Database backup verification failed: SQLite quick_check did not return ok.");
  } finally {
    readonly.close();
  }
  console.info(`Verified SQLite backup: ${backupPath} (SHA-256 ${hash(backup)}).`);
  return backupPath;
}
