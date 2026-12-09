import "dotenv/config";
import { assertAllowedDatabase, backupSQLite } from "./database-safety.mjs";

const requested = process.argv[2];
if (!requested || !["dev.db", "demo.db", "test.db"].includes(requested))
  throw new Error("Usage: node scripts/backup-sqlite.mjs <dev.db|demo.db|test.db>");
const databasePath = assertAllowedDatabase(`file:./${requested}`, [requested]);
const result = await backupSQLite(databasePath);
if (!result) throw new Error(`No non-empty SQLite database exists at ${databasePath}; no backup was created.`);
