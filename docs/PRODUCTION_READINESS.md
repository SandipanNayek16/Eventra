# EVENTRA V5 release readiness

**Decision:** ready for local assignment review; production release is not certified.

## Verified locally on 2026-12-10

| Check | Observed result |
|---|---|
| `npm ci` | Passed; 510 packages installed, npm reported zero vulnerabilities. npm emitted a deprecation notice for the current ESLint 9 release line. |
| Prisma Client generation | `npm run db:generate` passed. |
| Lint / typecheck | Both passed. |
| Unit tests | 63 tests passed across 16 files. |
| Production build | `npm run build` passed with Next.js 16.5.1; analytics and ticket routes were included in the route manifest. |
| End-to-end tests | All 9 passed on a uniquely named isolated SQLite database, including two-organization analytics isolation, image reference privacy, capacity contention, ticket PDF and QR verification, builder persistence, and the desktop/mobile route audit. |
| Browser route audit | 121 route/viewport observations on the inherited route set; the added analytics page also passed desktop and mobile assertions/screenshots. No full WCAG audit is claimed. |
| Historical migrations | Populated fixture passed; all nine migrations applied and status checked on a separate new isolated SQLite fixture. |
| Prisma validation | `npx prisma validate` passed. |
| Dependency audit | `npm audit --audit-level=moderate` reported zero vulnerabilities. |
| Email sandbox | End-to-end confirmation messages were accepted and captured by the loopback-only SMTP server; no external delivery is claimed. |
| Screenshots | Route, builder, ticket-confirmation and analytics desktop/mobile PNG captures were generated locally; five optimized README WebP captures are refreshed by `npm run screenshots:docs`. |
| Production-build smoke | Local `next start` returned HTTP 200 for `/`, the reviewer public event and its public API using GET-only requests against the untouched demo database. This was not a hosted deployment. |

## Features verified

- Structured schedule, speaker, sponsor, FAQ, highlights, venue and contact sections survive editing/reload/publish and use the same renderer for preview and public pages.
- Section-level visibility, alignment, background and spacing are customizable. Structured image references are checked against organization ownership and published-media references.
- QR PDF tickets use the registration-time event/ticket presentation and registration name, include timezone and venue, and encode only an opaque registration reference.
- The verification API returns validity only, discloses no attendee data, and rate-limits requests. The reference is a bearer-style capability, protected by no-store/no-referrer controls in confirmation flows.
- Analytics derive from event-scoped database records, enforce organization ownership, group days in the event timezone, and provide real ticket/capacity metrics with date-range and bounded-row behavior.
- Cloudinary media proxy responses stream under an 8 MB cap and stop/cancel on overrun. A failed media-row insert causes an owner-scoped remote cleanup attempt.
- Email provider calls have a total execution deadline. Resend uses an idempotency key; standard SMTP still cannot guarantee exactly-once delivery after ambiguous acknowledgements.

## Still not production-verified

- No hosted deployment, persistent-volume restore drill, ingress-header overwrite, PostgreSQL migration/concurrency run, or production load test was performed.
- Cloudinary upload/delete and Resend delivery were not tested with real provider credentials. SMTP was a local capture only.
- The reviewer seed was not rerun during V5. Existing demo state was left untouched; E2E and migration tests used unique isolated databases.
- Full WCAG/assistive-technology, Lighthouse/Core Web Vitals and physical-device GPU checks remain outstanding.
- Event-wide photo galleries, promotional video, platform administrator, advanced min/max custom field constraints and participant file uploads remain unimplemented.
- No demo recording or official hiring score is supplied. The V5 audit includes an illustrative estimate based on the assignment rubric, not an official score.

## Database safety note

V5 did not reset, delete or synchronize `prisma/dev.db`, `prisma/demo.db`, or production data. E2E and migration fixture databases used unique isolated names. The prior V3 report documents that a development database was reset during an earlier diagnostic; that data was unrecoverable. V4 and V5 preserved that disclosure.

See [V5 final audit](V5_FINAL_RELEASE_AUDIT.md), [test results](TEST_RESULTS.md), [security audit](SECURITY_AUDIT.md), and [deployment notes](DEPLOYMENT.md).
