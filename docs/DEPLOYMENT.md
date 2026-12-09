# Deployment

No hosted deployment is configured or claimed. The verified environment uses SQLite for local evaluation.

## Local setup

```powershell
npm ci
Copy-Item .env.example .env
# Set AUTH_SECRET to at least 32 random characters.
npm run db:prepare
npm run db:generate
npm run db:push
npm run dev
```

`npm ci` does not generate Prisma Client in this checkout, so run `npm run db:generate` before typecheck/build. For a clean local database, tracked SQLite migrations are available with `npm run db:migrate:deploy`. Existing databases created with `db push` must be backed up and baseline-reviewed before switching to migrations; do not apply the initial migration as new over existing tables.

## Production decision still required

The checked-in Prisma schema and migrations target SQLite. For a multi-instance deployment, choose PostgreSQL/Neon and prepare provider-specific migrations, a safe SQLite data transfer, pooling configuration and target-database concurrency tests. Changing only the Prisma provider is not a verified migration.

Before deployment, configure `DATABASE_URL`, `AUTH_SECRET`, `NEXT_PUBLIC_APP_URL`, `CRON_SECRET`, trusted proxy behavior (`TRUSTED_PROXY_IP_HEADER` only when the ingress overwrites it), Cloudinary storage, Resend sender credentials, HTTPS, backups, monitoring and recovery procedures. Set `CRON_SECRET` to protect the email recovery route. No live services or credentials were available during this audit.

Build with `npm run build`; serve with `npm start` after deployment configuration is complete. The local production build passed, but that is not a hosted deployment result.
