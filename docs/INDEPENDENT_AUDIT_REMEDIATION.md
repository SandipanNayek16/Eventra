# EVENTRA independent audit remediation

**Verification date:** 2026-12-09
**Scope:** source review and local Windows/SQLite/Chromium checks. No hosted service was used.
**Disposition:** Local assignment review ready; not certified for production release.

## Changes implemented

- Event datetime-local values are interpreted and formatted in the selected IANA timezone. The helper detects ambiguous/nonexistent daylight-saving times and the event editor requires a resolution. Unit cases include Asia/Kolkata, America/New_York, Europe/London and UTC.
- Registration idempotency keys are checked before availability and current-form checks. Existing committed registrations replay safely, payload mismatch is rejected, and duplicate replay does not reserve another seat or resend email.
- New forms require one canonical required name and one canonical required email identity field with compatible field types. Legacy identity configuration is migrated; the builder exposes identity roles and blocks invalid publishing.
- Publish atomically snapshots the validated public presentation, including event and organization presentation data, typography, page/form, and ticket labels. Live capacity, availability, closure and publication state remain operational controls. Event edits use optimistic revision checks.
- Input validation covers IDs, choices, identity roles, ticket IDs, payload size, event times and form configuration. Public registration returns minimal confirmation data.
- Rate limits use atomic database buckets, account/email limits and normalized trusted-address handling. Forwarded client headers are ignored unless an explicitly selected trusted ingress header is configured.
- Registration email state records attempts/provider lifecycle, supports protected retry and stale/pending recovery, and only describes a message as accepted when provider acceptance is known. Live Resend behavior was not tested.
- The builder includes curated self-hosted heading/body font families and weights. Preview and public event use the shared renderer.
- Participant listing is paginated; CSV export uses stable field IDs, streams rows and protects spreadsheet formula prefixes.
- The E2E suite now exercises builder workflows, tenant isolation, registration, invalid/closed/unpublished cases, idempotency, capacity concurrency and visual route checks.

## Verification results

| Check | Result |
|---|---|
| `npm ci` | Pass; Prisma Client generation is then run explicitly via `npm run db:generate`. |
| `npm run lint` | Pass. |
| `npm run typecheck` | Pass. |
| `npm run test` | Pass: 5 files, 23 tests. |
| `npm run build` | Pass: optimized production build. |
| `npm run test:e2e` | Pass: 6 tests, including final-seat concurrency and tenant boundaries. |
| Browser route sweep | Pass: 110 observations across 10 routes and 11 viewport sizes. |
| `npx prisma validate` | Pass. |
| `npm run db:migrate:status` | Pass: 7 SQLite migrations; local DB up to date. |
| `npm audit --audit-level=moderate` | Pass: no vulnerabilities reported. |

Screenshots and the route gallery are in `outputs/eventra-production-audit/`; builder screenshots are in `outputs/eventra-builder-review/`. These are local Chromium captures and are not production/device performance evidence.

## Remaining gaps and risks

| Area | Status |
|---|---|
| Structured editorial content | Partial: typed schedule, speaker, sponsor, FAQ, venue/contact and highlight records are not fully implemented; existing copy sections remain compatible. |
| Additional media | Partial: multiple gallery image management and promotional video are not implemented. |
| Email | External provider, delivery/bounce evidence and hosted retry behavior are unverified. No Resend credentials were available. |
| Media storage | Production Cloudinary behavior is unverified; local upload path only was tested. |
| Database/deployment | SQLite only. No PostgreSQL migration/data-transfer plan was exercised and no hosted deployment exists. |
| Bonus features | QR ticket download, database-backed chart dashboard, safe reviewer seed and platform admin are incomplete. |
| Accessibility/performance | Responsive browser sweep only; full WCAG, screen reader, Lighthouse/Core Web Vitals, real-device GPU and load testing remain. |

Do not present these local results as deployment or third-party provider verification. See [assignment compliance](ASSIGNMENT_COMPLIANCE.md), [security audit](SECURITY_AUDIT.md), and [test results](TEST_RESULTS.md).
