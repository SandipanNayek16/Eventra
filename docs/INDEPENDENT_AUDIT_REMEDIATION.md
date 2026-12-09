# EVENTRA independent audit remediation

**Verification date:** 2026-12-09
**Scope:** local repository and SQLite environment only
**Disposition:** Local evaluation ready. Public production release is still conditional.

## Summary

This remediation addresses confirmed registration integrity, tenant/security, historical-answer, builder, and data-export defects. It adds three additive SQLite migrations; no existing table or column is dropped. Existing published page and form configurations are backfilled before the new snapshot behavior is used.

The changes do not certify a production deployment. No PostgreSQL/Neon database, hosted Vercel deployment, production email sender, or production image store was configured or tested in this run.

## Remediation completed

| Area | Change | Evidence |
|---|---|---|
| Capacity concurrency | Event and ticket reservations compare counters to live database capacity columns in their conditional updates. Capacity cannot be oversold based on a stale value read before the transaction. | E2E security/capacity test submits 20 parallel requests against both a one-seat event and a one-seat category; exactly one request succeeds in each case. SQLite only. |
| Event deletion | Deletion is one conditional database operation requiring no registrations. Ownership is checked first so foreign IDs remain 404; an owned event with registrations returns 409. | Cross-organization E2E assertions pass. |
| Registration retries | Optional idempotency keys are validated and hashed; a key is bound to a canonical request hash. A retry returns the original registration instead of consuming capacity again. Public UI retains its request key until an input changes. | E2E confirms first attempt 201, retry 200, same public ID, and counter remains 1. |
| Form values/history | Checkbox selections are JSON string arrays, numbers are JSON numbers, and select/radio accept exactly one configured value. `fieldId`, `valueJson`, field labels and form snapshots preserve the historical response. Legacy string `value` remains readable. | Unit tests cover exact-choice, duplicate-choice, number, email, phone and date validation. E2E checks stored number/checkbox JSON and historic labels after a form edit. |
| Identity fields | The builder can explicitly map a question to attendee name/email/phone; server-side validation checks type compatibility, required name, and unique roles. Legacy full-name/type fallback remains. | Builder E2E and registration E2E pass. |
| Publish behavior | Public page and form configuration are snapshotted when publishing; registrations validate against the published form. Existing published records are backfilled additively. | Builder E2E compares private preview and live public rendering; public API E2E checks only the documented public DTO fields are exposed. |
| Date/time | Shared event validation checks end/start and registration-open/close windows; IANA timezone is persisted and used for public, confirmation and email display. | Typecheck, unit, builder and registration E2E pass. No DST boundary matrix was run. |
| Media | Local upload URLs are accepted by the event schema only when their organization ID matches the signed-in tenant. Private local assets use `private, no-store`; upload input errors are handled without leaving the UI in a busy state. | E2E uploads a local image, checks cache policy, accepts the owner's URL and rejects a foreign tenant's URL. Cloudinary was not tested. |
| Authentication | AUTH_SECRET is checked before account creation; bcrypt inputs are capped at 72 UTF-8 bytes; logout increments a session version to revoke issued sessions; cookie-authenticated mutations reject mismatched browser Origin values. | E2E performs two-organization isolation, logout/login revocation and a forged-Origin request. |
| Rate limits | Replaced the process-local map with an atomic database upsert and hashed keys, so instances using the same database share limits. Expired buckets are cleaned periodically. SQLite writes are queued within a process to avoid lock-timeout failures under a local concurrent registration burst; database constraints and conditional updates remain authoritative across processes. | E2E exercised route limits and concurrent registration against SQLite. Trusted forwarded-IP behavior and PostgreSQL SQL compatibility remain deployment checks. |
| Email tracking | Registration stores send state, attempt count and last attempt; a tenant-protected retry route claims failed sends atomically and avoids retrying sent messages. Organizer attendee details show status and offer retry only for failed messages. | Code/type/build checks only for a configured email provider; the no-credential development path was exercised by registration E2E. Provider delivery and retry were not verified. |
| Attendee list/export | Registration list has bounded pagination with filtered totals. CSV uses stable field IDs in headers, includes historical fields, and streams rows in batches rather than loading the full event in memory. | E2E checks page totals, typed answer values, stable CSV header and attendee export. Large-volume behavior was not benchmarked. |
| WebGL warning | Pinned Three.js and its types to 0.182.0, which is compatible with the installed Fiber 9 peer range and predates the deprecated Clock constructor warning. | Full E2E run completed without the prior `THREE.Clock` warning. This is a compatibility pin pending Fiber's Timer migration. |

## Verification results

Commands run against this checkout:

| Check | Result |
|---|---|
| `npm run lint` | Pass, no lint warnings. |
| `npm run typecheck` | Pass. |
| `npm run test` | Pass: 2 test files, 7 tests. |
| `npm run build` | Pass: optimized production build; all listed app/API routes compiled. |
| `npm run test:e2e` | Pass: 6 tests. Includes builder desktop/mobile workflows, publish/register/confirmation, two-organization access, invalid form values, capacity races, idempotency, media ownership, CSV and route screenshots. |
| Browser route sweep | Pass: 110 route/viewport observations at 320, 375, 390, 430, 768, 1024, 1280, 1366, 1440 and 1920/2560 widths (11 widths total); 0 application HTTP failures, 0 failed app requests, 0 page errors. Screenshots are saved under `outputs/eventra-production-audit/screenshots/`. |
| `npm audit --audit-level=moderate` | Pass: 0 vulnerabilities reported. |
| `npx prisma validate` | Pass. |
| `npm run db:migrate:status` | Pass: 4 SQLite migrations found; database up to date. |

The browser route sweep runs against the local development server, not a hosted production deployment. Playwright emits a hydration warning in its screenshot process when it temporarily hides carets; the sweep records zero page errors and application request failures. The previous Three.js Clock deprecation warning is absent after the pin.

## Remaining requirements / risks

| Requirement | Status | Needed before production |
|---|---|---|
| PostgreSQL/Neon | **Not verified** | Generate and review provider-specific migrations, migrate a copy of real data without resetting it, validate pooling/indexes, and rerun concurrency/tenant tests on PostgreSQL. The checked-in migrations target SQLite. |
| Vercel/hosted deployment | **Not configured** | Link an authorized project, set production secrets, provision database/storage/email, deploy, and run the same checks against the deployment. No hosted result is claimed. |
| Email provider | **Not verified** | Configure Resend sender credentials/domain; verify sends, provider errors, retry, duplicate suppression and delivery/bounce handling. Current sends happen synchronously after registration; a process crash between insert and send leaves a pending record without an automatic outbox worker. Provider message IDs are not persisted. |
| Image storage | **Not verified for production** | Configure Cloudinary and exercise signed uploads/reads, unpublish cache behavior, cleanup and failure recovery. Local development uploads are not durable production storage. |
| Full content draft/publish | **Partial** | Page and form JSON are snapshot-published. Event title/date/description/banner and ticket presentation still use current event columns, so draft changes to those values may affect a live page. Expand the snapshot before promising a fully isolated draft. |
| Structured section editor | **Partial** | Section order and text are editable, but speakers, schedule rows, sponsor logos, FAQ pairs, venue/contact metadata and section images are not yet first-class typed content blocks. |
| Fonts and theming | **Partial** | Event accent and three distinct templates are available; the event builder does not yet offer a curated font-family picker. |
| Accessibility | **Partial** | Labels, keyboard section/field reordering, mobile builder panels and reduced-motion behavior are covered by current checks. A complete WCAG 2.2 AA, screen reader, focus management, contrast and real-device touch audit is outstanding. |
| Performance | **Local route evidence only** | Route response/resource observations and production compilation were recorded. No Lighthouse/Core Web Vitals lab run, real-user field data, target-device GPU profile, or production load test was performed. |
| Operational lifecycle | **Partial** | Rate-limit rows have periodic expiry cleanup. Upload retention, automated pending-email recovery, monitoring, backups/restore, log retention and incident procedures need production owners/configuration. |

## Assignment assessment

I do not assign a numeric score here because the evaluator's complete scoring rubric has not been independently re-read as part of this remediation pass. Functionality and security evidence above is local and should not be presented as production-service verification.
