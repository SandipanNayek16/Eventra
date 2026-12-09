# EVENTRA error audit report

**Date:** 2026-12-09  
**Scope:** source/configuration review, original assignment comparison, local SQLite, Next.js development server, Playwright browser run, and local production build. No hosted deployment was available. The assignment PDF is the rubric; the supplied long-form audit text was treated as the requested audit plan.

## Summary

- **Critical (P0) defects remaining:** 0.
- **High (P1) code defects found and fixed:** 3.
- **Medium (P2) code/tooling defects found and fixed:** 5.
- **Low (P3) code defects found:** 0.
- **Fixed implementation defects:** 8 of 8.
- **Known external/scale/accessibility limitations:** listed in [Production readiness](PRODUCTION_READINESS.md).
- **Residual warning:** Three.js emits a `THREE.Clock` deprecation warning. It is from the installed R3F/Three integration; the application code does not instantiate `THREE.Clock`. No browser runtime errors accompanied it.

## Findings and fixes

| ID | Severity | Affected file/route | Root cause and reproduction | Fix | Verification | Status |
|---|---|---|---|---|---|---|
| ERR-01 | P1 | `prisma/dev.db`; `/dashboard`, `/api/dashboard` | Existing local SQLite file lacked `Event.organizerName`, `Registration.formSnapshot`, and other current columns. Sign in, then load the dashboard: API returned 500/P2022. Previous E2E used a fresh test DB and had not exposed this local schema drift. | Backed up the DB to `work/audit/dev.db.before-schema-repair.sqlite`, confirmed it contained one organization and no event/ticket/registration records, applied additive `prisma db push`, verified schema diff was empty, and baselined the migration. | Fresh production smoke authenticated and read `/api/dashboard` with 200; Prisma migration status is up to date. | Fixed |
| ERR-02 | P1 | `src/app/api/events/[id]/route.ts`; event editor | An organizer could lower event capacity below already confirmed registrations. A stale pre-transaction read also made the check race-prone. | Added a conditional event counter update within the event transaction; capacity cannot be set below the current registration count. | E2E attempts to reduce a full event from capacity 2 to 1; API rejects with 400 and stored capacity remains 2. | Fixed |
| ERR-03 | P1 | `src/app/api/public/events/[slug]/register/route.ts`; public registration | The reservation write rechecked published/closed/capacity state but did not recheck cancellation, start time, or registration opening/closing dates if those changed after the initial read. | Reservation now conditionally rechecks publication, closure, cancellation, event start, registration window, and capacity in the same transaction as the counter update. | Registration window, unpublished/closed cases, and three 20-request concurrency scenarios pass. | Fixed |
| ERR-04 | P2 | `src/app/api/public/events/[slug]/register/route.ts`; public registration | The request schema accepted undeclared answer keys (they were not persisted, but accepting arbitrary data widened the input surface). | Request schema is strict, bounds field count/ID/value sizes, and rejects answer keys absent from the event’s form schema. | E2E sends an unknown `secret` field; API returns 400. | Fixed |
| ERR-05 | P2 | `src/app/api/public/events/[slug]/register/route.ts`; API error response | Unexpected persistence errors could be returned to a public caller as raw exception text. | Known capacity/duplicate conflicts retain safe messages; unknown errors are logged with sanitized class/code and return a generic 500 message. | Valid/invalid/duplicate/capacity registration flows pass. Unknown database-failure injection was not performed. | Fixed; fault injection not performed |
| ERR-06 | P2 | `prisma/migrations`; database release workflow | No migration history existed; `prisma migrate status` reported the database was not managed by Prisma Migrate. | Added a SQLite baseline migration and scripts for deploy/status. The existing local DB was backed up, compared to the model, and marked as already having the baseline. | Applied the migration to a fresh disposable SQLite DB; migration status reports up to date; schema diff is empty. | Fixed for SQLite; PostgreSQL migration still required |
| ERR-07 | P2 | `eslint.config.mjs`; `npm run lint` | ESLint walked Playwright’s transient `test-results` folder. Running lint while Playwright created/cleared it caused ENOENT. | Added global ignores for test results, Playwright reports, and coverage output. | `npm run lint` passes while the Playwright suite is running. | Fixed |
| ERR-08 | P2 | `src/lib/email.ts`; confirmation email | Email rendered event time in UTC without identifying the timezone, which could mislead attendees. | Email now explicitly includes `UTC` in the timestamp. | Typecheck/build and registration flows pass. No provider email was sent because credentials were absent. | Fixed in template; delivery unverified |

Duplicate account email conflicts also logged as `console.error` before returning the expected 409. Logging now occurs only for unexpected signup failures. This removed noisy error logs in the duplicate-account regression test.

## Test evidence

- `npm run lint`: passed.
- `npm run typecheck`: passed.
- `npm run test`: passed, 7 tests.
- `npm run test:e2e`: passed, 6 tests (final run 1.8 minutes).
- `npm run build`: passed.
- `npm audit --audit-level=moderate`: 0 vulnerabilities.
- `npx prisma validate`: passed.
- `npx prisma migrate deploy`: passed on a fresh disposable SQLite database; `migrate status` up to date.
- Browser sweep: 110 route/viewport checks, no app 4xx/5xx responses, failed app requests, page errors, overflow, or visible unlabeled controls.
- Capacity: category limit, event-wide limit, and two categories were each exercised with 20 simultaneous requests; counters matched committed registrations and no oversell occurred.

See [test results](TEST_RESULTS.md), [security audit](SECURITY_AUDIT.md), [performance report](PERFORMANCE_REPORT.md), [assignment compliance](ASSIGNMENT_COMPLIANCE.md), and [production readiness](PRODUCTION_READINESS.md). Browser evidence is in `outputs/eventra-production-audit/`.
