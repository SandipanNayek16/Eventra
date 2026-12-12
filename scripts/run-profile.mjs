// Reuse the same isolated application, database and mail server as the smoke test.
process.env.EVENTRA_PROFILE = "1";
await import("./production-smoke.mjs");
