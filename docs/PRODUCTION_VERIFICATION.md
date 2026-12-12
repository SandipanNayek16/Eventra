# Hosted production verification

Checked 12 December 2026 using read-only Neon and Vercel access. No hosted database or participant records were modified.

## PostgreSQL

- Neon project `eventra-production` is in `aws-us-east-1`; primary branch is ready and runs PostgreSQL 17.12.
- A read-only query connected to the `eventra` database successfully.
- The production schema contains the EVENTRA tables and `_prisma_migrations`. Its only migration row, `20261210000000_initial`, is marked finished and matches the repository's only PostgreSQL migration.
- Read-only aggregate counts were one organization, zero events and zero registrations. No participant details were queried.
- A schema comparison was unavailable because the primary branch has no parent branch to compare against. No temporary branch was created.

## Vercel production

- Project `eventra` has a ready production deployment on `eventra-event-techfest-2027.vercel.app`.
- The observed production deployment was built from `main` at `283346c2aa426e7c4a2d47ae2254c094d665f33f`. The verified release changes are pushed on `codex/creative-overhaul` at `34b383408ccb4408f277e5697ab33c9db893935a` and passed GitHub Actions run 30; they have not been merged to `main` or deployed to production.
- Production environment configuration includes the auth and PostgreSQL connection variables. Values were not read or copied into this report.
- The `eventra-media` private Blob store is active, connected to production and preview, and is not over quota.
- Vercel reported no runtime errors in the selected 24-hour error view and no runtime log entries in the latest 30-minute window.
- A read-only request to a deliberately nonexistent public event returned the expected HTTP 404 `Event not found.` response.

## External service limits

- Production does not currently list `RESEND_API_KEY`, `SMTP_URL`, or `EMAIL_FROM`; outbound email delivery through Resend or SMTP is not configured or verified.
- Cloudinary credentials are not configured. Production media is set up for Vercel Blob, but a real upload was not attempted because that would create hosted storage data.
- No production registration, email, file upload, or other data-writing smoke test was run. End-to-end service verification therefore remains limited to the read-only checks above.

## Safety

No database reset, migration, insert, update, delete, email send, or Blob upload was performed during this verification.
