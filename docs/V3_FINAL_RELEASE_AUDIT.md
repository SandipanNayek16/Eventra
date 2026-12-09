# EVENTRA V3 final release audit

**Audit date:** 2026-12-09<br>
**Base commit:** `7f30ae0f30be5581242f29d1c5f252fe8bace9bf`<br>
**Scope:** V3 release regression work, local SQLite/Chromium verification, and production-build smoke checks. This is not a hosted penetration test or production certification.

## Findings and disposition

| Finding | Severity | Root cause and reproduction | Fix and regression evidence | Actual result | Remaining limit |
|---|---|---|---|---|---|
| Published media could disagree with edited draft media | High | Replace an event banner after publishing, then request the old and new asset anonymously. Authorization used mutable event columns while public pages rendered the publication snapshot. | Authorization now checks exact structured references from published event snapshots, including section media and organization presentation assets. `e2e/security-capacity.spec.ts` covers publish A, draft B, publish B and unpublish. | Passed in the E2E suite. | Production Cloudinary object access was not configured or tested. |
| Public availability could disagree with registration rules | High | Change live registration windows or draft event dates after publishing while leaving the public page open. | Added a shared availability service and explicit API decision (`canRegister`, reason, seats, open/close times); registration transaction remains authoritative. Unit boundary tests and public API/browser regressions cover window and capacity changes. | 30 unit tests and E2E availability/capacity cases passed. | SQLite only; multi-instance concurrency was not tested. |
| Publishing a new form could race with validation of the old public form | High | Pause a request after it reads form A, publish form B, then allow reservation to continue. | Added independent `publishedFormVersion`, atomic reservation comparison, a non-production gated barrier, and a deterministic Playwright race. | Deterministic race passed; stale request is rejected and can be refreshed. | Does not substitute for PostgreSQL isolation testing. |
| Confirmation/email details could change when an organizer edits a draft | High | Register, then change event name/date/venue/ticket copy without republishing and revisit confirmation. | Registration stores a validated presentation snapshot; confirmation and email retry paths use it with legacy fallback. | E2E confirmed draft edits do not change the attendee's historical confirmation. | No official post-registration event-update workflow exists. |
| Pending confirmation emails had no configured scheduler | Medium | Leave a registration email pending and inspect deployment schedule. | Added bounded `GET` cron handler and a GitHub Actions 15-minute schedule with manual dispatch. Batch maximum is three. | Workflow and controlled test transport are locally implemented. | Automation runs only after repository variable `EVENTRA_CRON_URL` and secret `CRON_SECRET` are configured. Real Resend delivery is unverified. |
| Confirmation privacy header precedence was ambiguous | Medium | Request a real confirmation response and inspect response headers. | Route-specific header order was corrected. | Browser/API E2E verified `private, no-store`, `no-referrer`, and no-index behavior. | Hosted CDN/header behavior was not checked. |
| Missing trusted proxy data could disable address limits | High | Exercise production limiter without a configured/selected trusted ingress address. | Production fails closed for protected address-limited actions; untrusted forwarded headers are not accepted. Event-wide rate limiting now runs before per-email limiting. | Unit tests cover proxy configuration behavior; E2E covers submission and abuse boundaries. | Deployment must configure an ingress that overwrites the selected single-address header. Database outage behavior depends on the DB being available and should be monitored. |
| A lost registration response could result in uncertainty on refresh | Medium | Commit registration, drop POST response, then refresh the public page. | Session-scoped random idempotency key and minimal no-store recovery lookup were added; changing participant input replaces the key. | Browser-level lost-response/refresh test passed; existing replay fingerprint remains server-authoritative. | Browser storage is per-tab session storage and cannot recover after all tab/session state is cleared. |
| Organization onboarding relied on a logo URL | Medium | Complete signup and attempt owned image/profile management. | Signup routes into authenticated settings; profile API validates ownership/password changes; UI supports upload progress, preview, replace/remove, description and contact edits. | Onboarding E2E passed. | Durable production media requires Cloudinary credentials/configuration. |
| No reviewer seed credentials were supplied | Submission | Start from a clean local checkout and inspect seed/setup instructions. | Added `npm run db:seed`, deterministic fictional reviewer/tenant accounts, four sample events and registration data in isolated `prisma/demo.db`, plus README walkthrough. | Seed completed twice successfully; both runs remained successful without duplicate sample registrations. | Password is demo-only. Seed refuses when `NODE_ENV=production`; reviewers must explicitly point the app at `file:./demo.db`. |
| Settings route failed production prerender | High | Run the production build after onboarding route addition. | Removed static `useSearchParams` dependency and hardened upload/save response handling. | Initial build exposed it; fixed build then passed. | None observed locally. |

## Verification results

| Check | Result |
|---|---|
| `npm run db:seed` | Passed twice against isolated `prisma/demo.db`. |
| `npm run lint` | Passed. |
| `npm run typecheck` | Passed. |
| `npm run test` | Passed: 7 files, 30 tests. |
| `npm run build` | Passed: optimized Next.js production build. |
| `npm run test:e2e` | Passed: 9 tests in the final full run. |
| Responsive route audit | Passed: 121 observations across 11 routes and 11 viewports (320×568 through 2560×1440); zero recorded horizontal overflow, unlabeled visible controls, browser errors, failed application responses, or non-abort failed app requests. |
| Local performance observations | Median response-start 57 ms, DOMContentLoaded 73 ms, and resource transfer 7,524 bytes across the sweep. These are local browser observations, not Core Web Vitals or field performance. |
| Prisma validation | Passed. |
| Fresh SQLite migration test | Passed: all 8 migrations applied to an isolated fresh database; migration status reported up to date. |
| `npm audit --audit-level=moderate` | Passed: 0 vulnerabilities reported. |
| Production server smoke | Passed separately from `next dev`: `/`, a seeded public event page, and its public event API each returned HTTP 200. |
| `git diff --check` | Passed; Git emitted only Windows line-ending notices. |

Visual captures and the HTML report are generated locally under `outputs/eventra-production-audit/`. That directory is ignored by Git and is not part of the pushed repository; the committed Playwright visual audit regenerates the captures.

## Assignment status and open work

The mandatory core workflow (organization signup/authentication, event management, landing/form builders, ticket categories, publishing, public registration, participant management, CSV export) is implemented and exercised locally. The reviewer can use the demo seed documented in the README. The typed schedule/speaker/sponsor/FAQ/venue/contact section editors, downloadable QR tickets, real analytics charts, multiple event gallery/video, and platform administrator are not implemented. A demo video was not recorded.

## Production status and risks

- **Release decision:** suitable for local assignment review; not certified as production-ready or deployed.
- **Database:** SQLite is retained because it is permitted by the assignment. A fresh migrated SQLite database was verified. `prisma/dev.db` was reset during this audit by an incorrectly targeted diagnostic command; no backup copy was present in the checkout, so its prior local contents could not be restored. The app data in that development database is therefore lost. The isolated `prisma/demo.db` reviewer seed and `prisma/test.db` test database remain separate. Recreate any local development data or point the server to the demo DB.
- **External providers:** no Resend, Cloudinary, hosted database, or production credentials were supplied. Their live behavior is not claimed as verified.
- **Scheduler:** GitHub Actions is checked in but requires `EVENTRA_CRON_URL` repository variable and `CRON_SECRET` repository secret.
- **Hosting:** no live deployment, production proxy, backup/restore, CDN, load, or multi-instance test was performed.
- **Accessibility/performance:** responsive browser audit only. No full WCAG, screen reader, Lighthouse, Web Vitals, GPU profiling, or sustained load assessment was run.

## Reviewer credentials

- Main reviewer: `reviewer@eventra.demo` / `Eventra-Demo-Only-2026!`
- Tenant-isolation account: `second@eventra.demo` / `Eventra-Demo-Only-2026!`

These are fictional development-only seed credentials. Never reuse them in production.
