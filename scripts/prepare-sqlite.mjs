import { closeSync, existsSync, mkdirSync, openSync } from "node:fs";
import { resolve } from "node:path";

const databasePath = resolve("prisma/dev.db");
mkdirSync(resolve("prisma"), { recursive: true });
if (!existsSync(databasePath)) closeSync(openSync(databasePath, "a"));
console.info("SQLite database file is ready at prisma/dev.db.");
