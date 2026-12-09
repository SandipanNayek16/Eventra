import { closeSync, existsSync, mkdirSync, openSync } from "node:fs";
import "dotenv/config";
import { assertAllowedDatabase, prismaRoot } from "./database-safety.mjs";

const databasePath = assertAllowedDatabase(process.env.DATABASE_URL, ["dev.db"]);
mkdirSync(prismaRoot, { recursive: true });
if (!existsSync(databasePath)) closeSync(openSync(databasePath, "a"));
console.info(`SQLite development database is ready at ${databasePath}.`);
