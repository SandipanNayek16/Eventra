# EVENTRA — Experiences Start Here

Eventra is a full-stack event management and free registration platform. It gives an organization a private workspace to create a public event page, configure its registration form and free ticket categories, publish the page, and manage its attendees.

## Stack and choices

- Next.js App Router + React + strict TypeScript: one maintainable app for public pages and protected APIs.
- Prisma + SQLite: relational modeling, atomic writes, and a zero-service local setup. Move to PostgreSQL for a multi-instance deployment.
- Zod: server validation for event and registration inputs.
- bcryptjs + jose: password hashing and signed session cookies without storing passwords in sessions.
- Tailwind CSS 4 plus a small token-led CSS layer: responsive UI with a distinctive editorial visual system.

## Local setup

Requires Node.js 22.12+ and npm.

```powershell
npm ci
Copy-Item .env.example .env
# Set AUTH_SECRET to at least 32 random characters in .env.
npm run db:prepare
npm run db:generate
npm run db:push
npm run dev
```

Open http://localhost:3000, create an organization account, then create an event. A development database is stored at `prisma/dev.db`.

### Reviewer demo

The idempotent demo seed writes only to the separate `prisma/demo.db` SQLite file. It refuses to run when `NODE_ENV=production`; it does not clear `dev.db` or an arbitrary `DATABASE_URL` database.

```powershell
npm run db:seed
$env:DATABASE_URL = "file:./demo.db"
npm run dev
```

Reviewer organization: **reviewer@eventra.demo** / **Eventra-Demo-Only-2026!**<br>
Tenant-isolation organization: **second@eventra.demo** / **Eventra-Demo-Only-2026!**

The credentials are fictional, local-demo-only credentials and must not be reused for production. To restore the normal development database in PowerShell, set `$env:DATABASE_URL = "file:./dev.db"` before starting the server.

Suggested reviewer walkthrough: sign in as the reviewer; open the published Design Weekend and inspect attendees and CSV export; visit its public registration page; inspect the past Listening Room; then inspect the unpublished Draft Edition in the builder. Sign in as the second organization to verify the tenant boundary and view its separate City Table event. See [the demo walkthrough](docs/DEMO_SCRIPT.md).

## Configuration

| Variable                       | Required    | Purpose                                              |
| ------------------------------ | ----------- | ---------------------------------------------------- |
| `DATABASE_URL`                 | Yes         | Prisma SQLite connection, default `file:./dev.db`    |
| `AUTH_SECRET`                  | Yes         | Random secret (32+ characters) for signed sessions   |
| `NEXT_PUBLIC_APP_URL`          | Recommended | Canonical app URL                                    |
| `RESEND_API_KEY`, `EMAIL_FROM` | Optional    | Send registration confirmation emails through Resend |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | Optional | Store event banners and logos; required for uploads in production |
| `CRON_SECRET`                  | Optional    | Protect the pending registration-email recovery endpoint |
| `TRUSTED_PROXY_IP_HEADER`      | Optional    | Trust a single `x-real-ip` or `x-vercel-forwarded-for` only when the configured ingress overwrites it |

Do not commit `.env`. The repository includes `.env.example` only.

## Data model

```mermaid
erDiagram
  Organization ||--o{ Event : owns
  Event ||--o{ TicketCategory : offers
  Event ||--o{ Registration : receives
  TicketCategory ||--o{ Registration : selected_for
  Registration ||--o{ RegistrationAnswer : stores
```

Events store structured page and form configuration as JSON. Ticket categories hold a capacity and an atomic sold counter. Events also keep an atomic registration counter so both event and category limits can be checked in a single write transaction. Registration answers retain typed JSON values and a form snapshot so historical responses remain readable. Additive SQLite migrations are tracked; inspect and baseline any database previously created with `db push` before switching it to migrations.

## Security and tenant model

Passwords are bcrypt hashed. A seven-day signed JWT is stored in an HttpOnly, SameSite=Lax cookie and is revoked on logout. All organizer APIs resolve the session on the server, then include `organizationId` in database lookups. Public event reads require `isPublished`; publish actions atomically snapshot public event presentation, typography, organizer identity, page, form and ticket labels while registration availability and capacity remain live. Editor saves use optimistic revision checks. Registrations validate against the published form, atomically reserve live capacity, and accept idempotency keys for safe retries. CSV output streams pages, identifies dynamic columns by stable field IDs, quotes cells, and neutralizes spreadsheet formula prefixes. See [docs/SECURITY.md](docs/SECURITY.md).

## Included workflows

- Organization registration, login and logout.
- Dashboard totals, upcoming events and recent registrations.
- Event details, editable banner/logo uploads, public headline, highlights, editable page section copy and order, color theme, dynamic registration fields and ticket categories.
- Curated, self-hosted typography choices with independent heading/body fonts and weight controls; builder preview and public event share the same renderer.
- Publish/unpublish and close registration; readable unique public slugs.
- Event cancellation, private page preview, safe deletion for events with no registrations, dashboard past/upcoming groups.
- Public event registration and registration ID confirmation.
- Participant search and ticket filter, paginated answer details, protected email retry, and streamed CSV export.
- Responsive marketing, dashboard and attendee interfaces with reduced-motion support.
- An original React Three Fiber hero, a GSAP scroll story, and Motion-powered dashboard and registration feedback with reduced-motion and mobile fallbacks.

## Not implemented / limitations

- Confirmation email delivery uses Resend when `RESEND_API_KEY` and `EMAIL_FROM` are configured. Without those values, the registration still succeeds, confirmation is shown in the browser, and the local server logs that email was skipped. Provider delivery has not been verified because no credentials were supplied.
- In development, verified JPEG/PNG/WebP files are stored locally under `var/uploads`; production uploads require Cloudinary configuration. SVG is intentionally rejected.
- The page/form builder supports drag-and-drop and accessible keyboard reorder controls.
- Content sections are editable plain-text blocks; structured schedule sessions, speaker profiles, sponsor entries, FAQ records, and section image sets are not implemented.
- No organization email verification/password reset or platform admin is included.
- No QR ticket, analytics chart, or registration-over-time visualization is included.
- Rate limits use hashed database buckets and per-email/account limits. Forwarded client IP headers are ignored unless `TRUSTED_PROXY_IP_HEADER` is configured for an ingress that overwrites the chosen single-address header.
- Production deployment is not configured or claimed. A PostgreSQL schema/migration, data transfer, provider verification, and concurrency validation are still required before multi-instance hosting.

See [docs/INDEPENDENT_AUDIT_REMEDIATION.md](docs/INDEPENDENT_AUDIT_REMEDIATION.md) and [IMPLEMENTATION_STATUS.md](IMPLEMENTATION_STATUS.md) for evidence and remaining work.

## Quality commands

```bash
npm run lint
npm run typecheck
npm run build
npm run test
npm run test:e2e
```

The Playwright suite resets and uses `prisma/test.db`; it does not touch `prisma/dev.db` or `prisma/demo.db`. Install Chromium once with `npx playwright install chromium`. See [docs/TESTING.md](docs/TESTING.md) for verification results and [docs/DEMO_SCRIPT.md](docs/DEMO_SCRIPT.md) for a short walkthrough.

## Deployment

For a multi-instance production deployment, switch the Prisma datasource to PostgreSQL, set `DATABASE_URL`, run migrations in CI, set an unpredictable `AUTH_SECRET`, configure a durable image store and email provider, and set the correct `NEXT_PUBLIC_APP_URL`. See [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md). A live deployment has not been made.

## Attribution

The event photography on the marketing page uses remote Unsplash image URLs. Icons are provided by Lucide. The product layout and content are original.
