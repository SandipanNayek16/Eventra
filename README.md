# EVENTRA — Experiences Start Here

Eventra is a full-stack event management and free registration platform. It gives an organization a private workspace to create a public event page, configure its registration form and free ticket categories, publish the page, and manage its attendees.

## Stack and choices

- Next.js App Router + React + strict TypeScript: one maintainable app for public pages and protected APIs.
- Prisma + SQLite: relational modeling, atomic writes, and a zero-service local setup. Move to PostgreSQL for a multi-instance deployment.
- Zod: server validation for event and registration inputs.
- bcryptjs + jose: password hashing and signed session cookies without storing passwords in sessions.
- Tailwind CSS 4 plus a small token-led CSS layer: responsive UI with a distinctive editorial visual system.

## Visual overview

![EVENTRA marketing homepage](docs/screenshots/marketing.webp)

| Organization dashboard | Public event page |
| --- | --- |
| ![Dashboard](docs/screenshots/dashboard.webp) | ![Public event](docs/screenshots/public-event.webp) |

![Three-panel landing page builder](docs/screenshots/page-builder.webp)

![Registration analytics dashboard](docs/screenshots/analytics.webp)

The README contains five optimized product screenshots. Regenerate detailed route and viewport evidence with `npm run test:e2e`; refresh these compressed captures with `npm run screenshots:docs`.

## Final demo recording

[Watch the captioned browser walkthrough](docs/demo/eventra-final-demo.webm) (**3:04.56, 1920×1080, silent**). It visibly covers organization signup, event creation and publishing, attendee registration, confirmation email capture, the downloadable ticket, QR verification, participant export and analytics. Narration text and timecodes are in [the demo script](docs/DEMO_SCRIPT.md). The recording uses isolated local SQLite and a loopback SMTP sandbox; it is not a hosted deployment or external email test.

## Local setup

Requires Node.js 22.16+ and npm. The SQLite online backup helper uses the built-in `node:sqlite` backup API, available from Node.js 22.16.

Windows PowerShell:

```powershell
npm ci
Copy-Item .env.example .env
# Set AUTH_SECRET to at least 32 random characters in .env.
npm run db:prepare
npm run db:generate
npm run db:push
npm run dev
```

macOS/Linux:

```bash
npm ci
cp .env.example .env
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

On macOS/Linux:

```bash
npm run db:seed
DATABASE_URL="file:./demo.db" npm run dev
```

Reviewer organization: **reviewer@eventra.demo** / **Eventra-Demo-Only-2026!**<br>
Tenant-isolation organization: **second@eventra.demo** / **Eventra-Demo-Only-2026!**

The credentials are fictional, local-demo-only credentials and must not be reused for production. To restore the normal development database in PowerShell, set `$env:DATABASE_URL = "file:./dev.db"` before starting the server.

Suggested reviewer walkthrough: sign in as the reviewer; open the published Design Weekend and inspect attendees and CSV export; visit its public registration page; inspect the past Listening Room; then inspect the unpublished Draft Edition in the builder. Sign in as the second organization to verify the tenant boundary and view its separate City Table event. See [the demo walkthrough](docs/DEMO_SCRIPT.md).

## Configuration

| Variable                       | Required    | Purpose                                              |
| ------------------------------ | ----------- | ---------------------------------------------------- |
| `DATABASE_URL`                 | Yes         | Local SQLite (`file:./dev.db`) or pooled production PostgreSQL URL |
| `DIRECT_URL`                    | For PostgreSQL migrations | Unpooled Neon URL used by Prisma Migrate; never sent to browser code |
| `AUTH_SECRET`                  | Yes         | Random secret (32+ characters) for signed sessions   |
| `NEXT_PUBLIC_APP_URL`          | Required for confirmation links and QR tickets | Canonical app URL; use HTTPS in production |
| `EVENTRA_ALLOW_INSECURE_LOCAL_TICKETS` | Local production smoke only | Set to `1` only for loopback HTTP (`localhost` or `127.0.0.1`); never enable it for a hosted origin |
| `RESEND_API_KEY`, `EMAIL_FROM` | Optional    | Send registration confirmation emails through Resend |
| `SMTP_URL`                      | Optional    | Use SMTP; locally point it at the loopback capture sandbox |
| `BLOB_STORE_ID` | Vercel OIDC | Connect a private Vercel Blob store to the project for event banners, galleries, and organization logos. Vercel supplies the store ID and short-lived OIDC authorization. |
| `BLOB_READ_WRITE_TOKEN` | Optional | Supported for token-based Vercel Blob connections and non-Vercel hosting. Vercel adds it when needed; keep it server-side. |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | Optional | Alternative authenticated media provider; takes precedence when all three are configured. |
| `CRON_SECRET`                  | Optional    | Protect the pending registration-email recovery endpoint |
| `TRUSTED_PROXY_IP_HEADER`      | Required for protected production routes | Set to `x-real-ip` or `x-vercel-forwarded-for` only when ingress overwrites it and direct origin access is blocked |

Production Vercel deployments use Neon PostgreSQL. Configure both Neon URLs, a unique `AUTH_SECRET`, `NEXT_PUBLIC_APP_URL`, and `TRUSTED_PROXY_IP_HEADER=x-vercel-forwarded-for` in the Production environment. Run `npm run db:migrate:deploy:postgres` with `DIRECT_URL` before deploying a schema change. Local development and the isolated reviewer seed continue to use separate SQLite files. The checked-in `prisma/demo.db` is not copied to production.

For hosted database checks, `npm run db:smoke:postgres` verifies the pooled runtime connection and a rolled-back rate-limit transaction. To verify signup, login, and session lookup, start a local app against Neon and run `npm run auth:smoke:postgres`; it removes its uniquely generated organization and rate-limit rows afterward.

Do not commit `.env`. The repository includes `.env.example` only.

## Data model

```mermaid
erDiagram
  Organization ||--o{ Event : owns
  Organization ||--o{ MediaAsset : stores
  Event ||--o{ TicketCategory : offers
  Event ||--o{ Registration : receives
  TicketCategory ||--o{ Registration : selected_for
  Registration ||--o{ RegistrationAnswer : stores
  RateLimitBucket {
    string keyHash PK
    int count
    datetime resetAt
  }
  Registration {
    string publicId UK
    string confirmationToken UK
    string verificationToken UK
    string ticketDownloadToken UK
  }
```

The diagram shows the persisted ownership and registration relations; each of the four registration identifiers/credentials is unique, and the three private tokens are nullable for historical compatibility.

Events store structured page and form configuration as JSON. Ticket categories hold a capacity and an atomic sold counter. Events also keep an atomic registration counter so both event and category limits can be checked in a single write transaction. Registration answers retain typed JSON values and a form snapshot so historical responses remain readable. Human-readable registration references are separate from private confirmation, QR-verification and PDF download tokens. An additive migration adds the private confirmation token without rewriting registrations; historical rows receive missing private tokens during idempotency recovery or an authorized organizer email retry. Existing `db push` databases must be backed up and migration-baseline reviewed before switching to tracked migrations.

## Product assumptions

- Registration and ticket categories are free; the product does not take payments.
- One completed registration reserves one place. Event-wide and per-category capacity limits both apply.
- Event dates and analytics buckets use the event's selected IANA timezone.
- Publishing snapshots page, form and ticket presentation. Capacity and registration availability remain live operational data.
- The QR carries a random verification-only token and returns validity without attendee details. Confirmation and ticket download use separate private tokens; none can be exchanged for the others.
- Each account belongs to one organization. Organization members can manage only that organization's records.

## Security and tenant model

Passwords are bcrypt hashed. A seven-day signed JWT is stored in an HttpOnly, SameSite=Lax cookie and is revoked on logout. All organizer APIs resolve the session on the server, then include `organizationId` in database lookups. Public event reads require `isPublished`; publish actions atomically snapshot public event presentation, typography, organizer identity, page, form and ticket labels while registration availability and capacity remain live. Editor saves use optimistic revision checks. Registrations validate against the published form, atomically reserve live capacity, and accept idempotency keys for safe retries. CSV output streams pages, identifies dynamic columns by stable field IDs, quotes cells, and neutralizes spreadsheet formula prefixes. See [docs/SECURITY.md](docs/SECURITY.md).

## Included workflows

- Organization registration, login and logout.
- Dashboard totals, upcoming events and recent registrations.
- Event details, editable banner/logo uploads, public headline, highlights, editable page section copy and order, color theme, dynamic registration fields and ticket categories.
- Structured schedule, speakers, sponsors, FAQs, highlights, venue and contact sections with ordered items, visibility/layout controls, uploads and live preview. Public and private preview share the same renderer.
- Curated, self-hosted typography choices with independent heading/body fonts and weight controls; builder preview and public event share the same renderer.
- Publish/unpublish and close registration; readable unique public slugs.
- Event cancellation, private page preview, safe deletion for events with no registrations, dashboard past/upcoming groups.
- Public event registration, private confirmation, and separate downloadable ticket authorization.
- Branded Unicode PDF and printable QR tickets built from the registration-time snapshot. QR verification returns validity only; independent random tokens authorize confirmation and PDF access.
- Registration field rules for text length, number ranges, date ranges and checkbox selection counts, enforced in the builder preview, public form and server API.
- Event photo galleries with owned-image uploads, captions, alternative text, reorder/remove controls, masonry/grid/filmstrip layouts and an accessible keyboard/mobile lightbox.
- Promotional video sections with allowlisted YouTube/Vimeo URL validation, editable thumbnails/captions, click-to-load embeds and no sound autoplay.
- Organization-scoped registration analytics: date filters, event-timezone trend buckets, ticket mix, capacity/remaining-seat metrics and recent activity.
- Participant search and ticket filter, paginated answer details, protected email retry, and streamed CSV export.
- Responsive marketing, dashboard and attendee interfaces with reduced-motion support.
- An original React Three Fiber hero, a GSAP scroll story, and Motion-powered dashboard and registration feedback with reduced-motion and mobile fallbacks.
- Uploads are decoded, dimension-bounded and re-encoded to metadata-stripped WebP. Local media is private by organization and public only while referenced by a published event. Vercel production can use private Blob assets behind the same ownership-aware proxy; Cloudinary remains an alternative authenticated provider.
- Local review can capture generated confirmation messages over SMTP without sending them externally.

## Not implemented / limitations

- Confirmation messages use Resend when configured or SMTP when `SMTP_URL` is configured. Without a transport, registration still succeeds and the email state is shown honestly as skipped locally or failed in production. External Resend delivery is not verified.
- For local email capture, run `npm run email:sandbox` and set `SMTP_URL=smtp://127.0.0.1:2525` plus `EMAIL_FROM=EVENTRA Sandbox <events@eventra.test>` in `.env`. Captured `.eml` messages are stored under ignored `work/email-captures/`; this sandbox does not deliver externally.
- Draft media is private. Public authorization follows current published references; unpublishing removes EVENTRA's public authorization. Previously downloaded copies cannot be recalled, and external caches outside EVENTRA's control may persist.
- The page/form builder supports drag-and-drop and accessible keyboard reorder controls.
- A platform-administrator role and private participant file-upload field are not implemented.
- No organization email verification/password reset or platform admin is included.
- Human-readable registration references and QR verification tokens do not authorize confirmation details or PDF downloads. Confirmation and download each require their own high-entropy private token. Historical records can receive missing tokens through idempotency recovery or an authorized organizer email retry; old confirmation links based on printed references must be reissued by an organizer. Protect private tokens and avoid logging them; responses use no-store/no-referrer protections.
- Unicode ticket rendering embeds Noto fonts and checks actual glyph coverage. Unsupported glyphs are marked in the PDF and the original identity is attached as UTF-8 text; coverage is script- and font-dependent, not universal.
- Analytics only report registrations retained in the configured database. The chart bounds a range to 100,000 rows and explicitly labels truncation; it is not a warehouse/reporting system.
- SMTP delivery cannot guarantee exactly-once delivery after an ambiguous acknowledgement; Resend retries use its idempotency key, but live external delivery is not verified.
- Rate limits use hashed database buckets and per-email/account limits. Protected production routes fail closed unless ingress configuration supplies a trusted, single-address header. Block direct origin access and configure `TRUSTED_PROXY_IP_HEADER` before production traffic.
- Production deployment is not configured or claimed. A PostgreSQL schema/migration, data transfer, provider verification, and concurrency validation are still required before multi-instance hosting.

See [docs/V7_FINAL_RELEASE_VERIFICATION.md](docs/V7_FINAL_RELEASE_VERIFICATION.md) for this release pass, [docs/V6_FINAL_RELEASE_AUDIT.md](docs/V6_FINAL_RELEASE_AUDIT.md) and earlier audits for historical evidence, and [IMPLEMENTATION_STATUS.md](IMPLEMENTATION_STATUS.md) for current status. The earlier V6 capture remains archived at [`docs/demo/eventra-demo-v6.webm`](docs/demo/eventra-demo-v6.webm); it omitted visible account creation, event creation and publishing. The final replacement is linked above and its prepared narration is in [docs/DEMO_SCRIPT.md](docs/DEMO_SCRIPT.md), with no recorded audio. The assignment has not been submitted and no official hiring score is claimed.

## Quality commands

```bash
npm run lint
npm run typecheck
npm run build
npm run test
npm run test:e2e
```

The Playwright suite creates a uniquely named, exclusive E2E database per run and never resets shared `dev.db`, `demo.db`, or `test.db`. It expects the loopback SMTP capture service on `127.0.0.1:2525`; start it with `npm run email:sandbox` before `npm run test:e2e`. Install Chromium once with `npx playwright install chromium`. See [docs/TESTING.md](docs/TESTING.md) and [docs/DEMO_SCRIPT.md](docs/DEMO_SCRIPT.md).

### Local production-build smoke

The production smoke creates its own uniquely named SQLite database, applies migrations, starts a loopback-only `next start`, and stops that server when complete. It exercises signup, publishing, public registration, local SMTP capture, confirmation, ticket PDF/QR authorization and analytics. It does not use the reviewer seed or shared development/demo database. Build with the same local canonical origin used by the smoke script:

```powershell
$env:NEXT_PUBLIC_APP_URL = "http://127.0.0.1:3200"
npm run build
# In a second terminal, start the loopback email capture service:
npm run email:sandbox
# Then run the isolated smoke:
npm run smoke:production
```

The loopback exception is enabled only by the smoke process itself. A hosted production URL must use HTTPS. Local development media uploads use the filesystem; hosted uploads require a connected private Vercel Blob store or Cloudinary credentials.

`npm run demo:record` makes a fresh captioned walkthrough at `docs/demo/eventra-final-demo.webm`. It starts its own development server and loopback SMTP capture, uses a unique isolated SQLite database, and performs signup, event creation/configuration, publication and registration through the browser UI. A read-only event lookup supplies the public slug after publishing. The current silent capture is 3:04.56 at 1920×1080; its prepared narration has not been recorded. The local email sandbox does not deliver externally. Recreating the ticket preview also requires Poppler's `pdftoppm` command; this is a recording utility, not an application runtime dependency. See [the full demo script and reviewer walkthrough](docs/DEMO_SCRIPT.md). The older V6 capture remains available as historical evidence, but it omitted the visible signup and publish steps.

## Deployment

For a multi-instance production deployment, switch the Prisma datasource to PostgreSQL, set `DATABASE_URL`, run migrations in CI, set an unpredictable `AUTH_SECRET`, configure a durable image store and email provider, and set the correct `NEXT_PUBLIC_APP_URL`. See [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md). A live deployment has not been made.

## Attribution

The event photography on the marketing page uses remote Unsplash image URLs. Icons are provided by Lucide. The product layout and content are original.
