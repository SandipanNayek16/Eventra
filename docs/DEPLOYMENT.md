# Deployment strategy

No hosted deployment is configured or claimed. For the assignment review, EVENTRA retains SQLite, which is permitted by the brief. The selected hosting strategy, if deployed, is a **single Node.js web-service instance with a persistent disk for SQLite**, plus Cloudinary for durable public media and Resend for email. This avoids an unverified database-provider rewrite.

## Persistent SQLite requirements

- Mount a persistent volume and set `DATABASE_URL` to an absolute SQLite file on that volume, for example `file:/var/data/eventra.db`.
- Keep one application instance. Do not horizontally scale a SQLite-backed service or place its file on an ephemeral filesystem.
- Run `npm run db:migrate:deploy` as a release step after taking a backup. Preserve the same persistent volume across deploys.
- Take scheduled consistent backups and document a restore drill. Do not treat a container image or ephemeral disk as a backup.
- Keep uploaded media in Cloudinary for production; local `var/uploads` is development-only.
- Configure `AUTH_SECRET`, `NEXT_PUBLIC_APP_URL`, `CRON_SECRET`, `RESEND_API_KEY`, `EMAIL_FROM`, Cloudinary credentials and the trusted ingress header only when the ingress overwrites it.
- Set GitHub repository variable `EVENTRA_CRON_URL` to the deployed `/api/cron/recover-registration-emails` URL and secret `CRON_SECRET` to the same strong scheduler token. The checked-in workflow runs every 15 minutes and requests a batch of at most three.

SQLite uses a single-writer model. The app applies atomic conditional capacity updates and has passed local concurrency tests, but a single instance and suitable persistent storage remain operating constraints. For multi-instance scale, plan a separate PostgreSQL migration, migrate data, verify JSON fields/constraints/rate-limit SQL and transaction behavior, then rerun tenant and final-seat concurrency tests against that target before switching.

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

The verified local migration path applies eight tracked SQLite migrations to a fresh database. Existing databases created using `db push` should be backed up and migration-baseline reviewed before conversion. Production deployment, backups, restore, ingress, Cloudinary, Resend and hosting behavior remain unverified.
