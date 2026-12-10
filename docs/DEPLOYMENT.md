# Deployment strategy

No hosted deployment is configured or claimed. Local SQLite operation is tested; PostgreSQL and hosted production infrastructure have not been tested. For a future assignment deployment, EVENTRA could retain SQLite on a single Node.js web-service instance with a persistent disk, plus Cloudinary for durable public media and Resend for email. Do not treat this plan as a verified deployment.

## Persistent SQLite requirements

- Mount a persistent volume and set `DATABASE_URL` to an absolute SQLite file on that volume, for example `file:/var/data/eventra.db`.
- Keep one application instance. Do not horizontally scale a SQLite-backed service or place its file on an ephemeral filesystem.
- Run `npm run db:migrate:deploy` as a release step after taking a backup. Preserve the same persistent volume across deploys.
- Take scheduled consistent backups and document a restore drill. Do not treat a container image or ephemeral disk as a backup.
- Keep uploaded media in Cloudinary for production; local `var/uploads` is development-only.
- Configure `AUTH_SECRET`, `NEXT_PUBLIC_APP_URL`, `CRON_SECRET`, a verified email transport, Cloudinary credentials and the trusted ingress header.
- Set `NEXT_PUBLIC_APP_URL` to the public canonical origin (HTTPS in production); private confirmation links and QR ticket PDFs use this origin.
- Set `TRUSTED_PROXY_IP_HEADER` to exactly `x-real-ip` or `x-vercel-forwarded-for`. Ingress must overwrite the selected header on every request, discard caller-supplied values, and block direct access to the app origin. Do not trust generic forwarded-header chains.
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

The SQLite migration history currently contains 11 additive migrations, including the event-media, structured landing-page, private ticket-token and private confirmation-token changes. `npm run db:migration-fixtures` validates a populated historical fixture and a separate fresh isolated database. Local SQLite operation has been tested; PostgreSQL schema/migrations and hosted production infrastructure have not. Existing databases created using `db push` must be backed up and migration-baseline reviewed before conversion. Production deployment, restore operations, ingress, Cloudinary, Resend and hosting behavior remain unverified. Standard SMTP does not guarantee exactly-once delivery when a provider acknowledgement is ambiguous.

## Local production smoke

`npm run smoke:production` tests a built app using a new uniquely named database. Build with `NEXT_PUBLIC_APP_URL=http://127.0.0.1:3200`, run `npm run email:sandbox` in a separate terminal, then run the smoke. The script sets the loopback-only HTTP exception internally, migrates its isolated database, exercises registration/email/ticket/QR/analytics, and shuts its local server down. It is a local production-build check, not a hosted deployment or provider verification. Do not enable the insecure local exception for a public origin.
