# EVENTRA V6 final release audit

**Review date:** 2026-12-10
**Scope:** final remediation and local release verification for the V6 brief.
**Decision:** core application workflows and a captioned 3m27s local demo recording are verified. The assignment has not been submitted. A hosted production release is not certified.

## Defects fixed in V6

| Finding | Resolution | Evidence |
|---|---|---|
| QR credential also exposed private confirmation/PDF access | Added independent random verification and PDF download tokens alongside the confirmation reference. QR verification returns validity only; cancellation invalidates it. Historical registrations receive absent tokens lazily. | E2E token-exchange tests, local production smoke and additive migration fixture. |
| Ticket PDFs stripped non-ASCII names | Embedded licensed Noto script fonts and shaping support for tested Bengali/Hindi scripts and accented Latin; unsupported content has a visible fallback that preserves identity in the ticket detail attachment. | Unit tests for script names and long text; generated local PDF inspected as PNG. |
| Production-mode local QR links required HTTPS even on loopback | Added validated canonical URL handling and a loopback-only exception enabled by the local smoke process. External production origin still requires HTTPS. | Canonical URL unit tests; local `next start` ticket PDF download and QR verification passed. |
| Confirmation could silently replace a malformed registration snapshot with mutable event data | Added a shared resolver for confirmation, PDF, email/retry and presentation paths. It accepts valid snapshots, documents missing legacy fallback, and returns a controlled error for malformed existing data. | Resolver regression tests and E2E published-snapshot checks. |
| Confirmation showed admission as valid after event cancellation | Added cancelled, invalid, valid and historical states; verification endpoint reflects cancelled status while historical registration details stay available. | E2E cancellation state and QR invalidation assertions. |
| Analytics chart lacked keyboard-readable numeric data | Added accessible View chart data table with date and registration count; retained visual chart and date filter. | E2E table assertions and route screenshots. |
| Gallery, promotional video and custom validation were incomplete | Added structured gallery/video editors that reuse existing media checks and shared preview/public renderer; added advanced text, number, date and checkbox rules enforced in preview, public form and server validation. | Builder E2E covers preview, publish, mobile layout, validation, URL safety and gallery interactions; unit tests cover schemas and URL allowlist. |

## Assignment coverage

| Area | Status |
|---|---|
| Organization auth, event management, dashboard, page/form builders, publishing, registration and ticket capacity | Implemented; locally tested |
| Tenant isolation and concurrent final-seat reservation | Passed against isolated SQLite E2E database |
| Email sandbox, participant management and CSV export | Implemented; local capture/export checks passed |
| Downloadable branded Unicode ticket and QR verification | Implemented; local production smoke passed |
| Event gallery, promotional video and advanced form constraints | Implemented; local E2E and unit checks passed |
| Platform administrator | Not implemented; optional module omitted |
| Private participant file upload | Intentionally omitted; private storage, download authorization and lifecycle were not sufficiently verified |
| Hosted deployment and live provider checks | Not performed |
| 3–5 minute demo recording | Completed locally; captioned silent capture is 207.32 seconds |

## Verification results

All commands below were actually run locally; full details and evidence constraints are in [TEST_RESULTS.md](TEST_RESULTS.md).

- `npm ci` — passed earlier in V6 cycle, 510 packages installed, zero install audit findings.
- `npm run db:generate` — passed.
- `npm run lint` — passed after the V6 implementation and demo capture script changes.
- `npm run typecheck` — passed after implementation changes.
- `npm run test` — 72 tests passed across 16 files.
- `npm run build` — optimized Next.js 16.5.1/Turbopack build passed.
- `npm run test:e2e` — 9/9 passed in 1.7 minutes; separate E2E database.
- `npm run db:migration-fixtures` — populated historical fixture passed; all 10 migrations applied to a separate fresh SQLite file.
- `npx prisma validate` — passed.
- `npm audit --audit-level=moderate` — zero moderate-or-higher vulnerabilities.
- `npm run smoke:production` — passed on local `next start` and a unique fresh database: signup, publish, registration, local SMTP capture, confirmation, ticket PDF, QR validation/token separation, analytics API, desktop and mobile page checks.
- `npm run screenshots:docs` — refreshed five compressed captures from browser evidence.
- `npm run demo:record` — passed; saved a 207.32-second video at `docs/demo/eventra-demo-v6.webm` and sample PDF ticket under `outputs/eventra-demo-v6/` using fictional data in an isolated database. The recording has no voice-over.

The route audit performed 121 route/viewport observations across 11 widths from 320 to 2560 CSS pixels. Assertions checked overflow, accessible names on visible controls, browser runtime errors, failing app responses and failed app requests. This is not a full WCAG audit. Visual route evidence is under `outputs/eventra-production-audit/screenshots/`, the production smoke ticket and desktop/mobile pages are under `outputs/eventra-production-smoke-2026-12-09T23-40-26-429Z-5ee6ec9b-aa7a-47d2-a964-7b76eb9c9372/`, the demo recording is `docs/demo/eventra-demo-v6.webm`, and refreshed product captures are in `docs/screenshots/`.

## Data model overview

```mermaid
erDiagram
  Organization ||--o{ Event : owns
  Event ||--o{ TicketCategory : offers
  Event ||--o{ Registration : receives
  TicketCategory ||--o{ Registration : selected_for
  Registration ||--o{ RegistrationAnswer : stores
  Organization ||--o{ MediaAsset : owns
```

Events retain structured page/form configuration and publication snapshots. Registrations retain submitted answers and the form/presentation snapshot. Nullable unique verification and download-token columns are migrated additively for compatibility; historical rows get tokens lazily when an authorized path needs them. The schema currently targets SQLite.

## Security and privacy model

- Bcrypt password hashes and signed HttpOnly sessions; secrets remain server-side.
- Organizer APIs validate route parameters and bodies and scope reads/writes by `organizationId`.
- Atomic ticket capacity reservation and registration insert occur inside one transaction; idempotency keys support safe retries.
- QR verifier sees an independent opaque token and returns only validity/cancellation state; it cannot grant confirmation or PDF access. PDF additionally requires the independent download token.
- Registration answer, confirmation and ticket details use immutable submitted/published presentation data, not mutable private draft content.
- User media is decoded, bounded and normalized, owned by an organization and public only through validated published references. Gallery uses this same media system.
- Production rate limits require a trusted ingress identity; ingress overwrite and direct-origin protection remain to be verified on hosting.

## Production readiness and remaining risks

- No deployment, PostgreSQL migration, PostgreSQL contention test, persistent restore drill, hosted proxy review, external Cloudinary/Resend send, or load test was run.
- Cloudinary and Resend credentials were not available. Local production smoke used loopback SMTP capture and no media upload.
- Standard SMTP may duplicate after an ambiguous provider acknowledgement. Email verification/password reset are not implemented.
- Platform admin and participant document uploads are omitted. No official assignment score is claimed.
- The captioned recording has no voice-over; add narration if the evaluator expects it. The walkthrough is in [DEMO_SCRIPT.md](DEMO_SCRIPT.md).
- No hosted submission was made. Final repository push/assignment submission remains the user's action.
- The V3 report records an earlier unrecoverable development DB reset. V6 used unique databases and did not reset, delete or sync shared `dev.db` or `demo.db`.

## Release freeze

V6 requested release freeze after mandatory application functionality was verified. This audit records the locally verified code state; no deployment, production database migration, release tag, commit or push is claimed. Changes after this point should be limited to defects found during final review and submission packaging.

**No official hiring score is supplied.**
