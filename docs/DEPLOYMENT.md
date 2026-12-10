# Deployment strategy

Local development and the reviewer seed remain on isolated SQLite databases. The Vercel production runtime uses the Neon PostgreSQL client generated from `prisma/postgres/schema.prisma`; the original SQLite schema and 11-migration history remain in place for local workflows and historical migration fixtures. The Neon production database starts with the current schema and no copied local demo records. `prisma/dev.db` was empty when the hosted database was prepared; the separate demo seed remains local.

## Vercel and Neon configuration

- Configure `DATABASE_URL` with Neon’s pooled PostgreSQL connection string for Vercel serverless traffic.
- Configure `DIRECT_URL` with Neon’s direct, unpooled connection string for Prisma Migrate.
- Set a unique random `AUTH_SECRET` of at least 32 characters, `NEXT_PUBLIC_APP_URL` to the canonical HTTPS deployment URL, and `TRUSTED_PROXY_IP_HEADER=x-vercel-forwarded-for`.
- Vercel documents `x-vercel-forwarded-for` as the client IP header and says it is equivalent to `x-forwarded-for`; Vercel overwrites `x-forwarded-for` at its edge to prevent spoofing. See [Vercel request headers](https://vercel.com/docs/headers/request-headers).
- Apply the additive baseline with `npm run db:migrate:deploy:postgres` using `DIRECT_URL`. The command refuses non-Neon PostgreSQL targets and permits only `migrate deploy` or `migrate status`.
- The `build` command generates the PostgreSQL Prisma client while the normal `@prisma/client` remains the SQLite client for local testing.
- Set `CRON_SECRET` and the GitHub Actions `EVENTRA_CRON_URL` variable to enable the registration-email recovery schedule. Configure verified Resend/SMTP and Cloudinary credentials separately when those services are ready.

The database is in `aws-us-east-1`, matching the current Vercel function region (`iad1`). Neon is on the account’s Free plan and allows a 0.25 CU minimum; monitor usage and configure a suitable backup/restore plan before broader production traffic. The PostgreSQL baseline is applied. Smoke checks passed for the pooled runtime connection, rate-limit upsert, rollback, and signup/login/session using a disposable organization that was removed after verification. The production Vercel signup, login, and session request path has passed a disposable auth smoke test. Final-seat concurrency and the complete public registration workflow on PostgreSQL still need verification. External Cloudinary and Resend delivery are not verified.

## Local setup

```powershell
npm ci
Copy-Item .env.example .env
# Set AUTH_SECRET to at least 32 random characters.
npm run db:prepare
npm run db:generate
npm run db:migrate:deploy
npm run dev
```

The SQLite migration history contains 11 migrations, including event media, structured landing pages and private ticket/confirmation tokens. `npm run db:migration-fixtures` still validates a populated historical SQLite fixture and a separate fresh SQLite database. PostgreSQL uses a separate generated baseline under `prisma/postgres/migrations`; verify the live target with `npm run db:migrate:status:postgres`. Existing SQLite demo records are not copied into production. Standard SMTP does not guarantee exactly-once delivery when a provider acknowledgement is ambiguous.

## Local production smoke

`npm run smoke:production` tests a built app using a new uniquely named database. Build with `NEXT_PUBLIC_APP_URL=http://127.0.0.1:3200`, run `npm run email:sandbox` in a separate terminal, then run the smoke. The script sets the loopback-only HTTP exception internally, migrates its isolated database, exercises registration/email/ticket/QR/analytics, and shuts its local server down. It is a local production-build check, not a hosted deployment or provider verification. Do not enable the insecure local exception for a public origin.
