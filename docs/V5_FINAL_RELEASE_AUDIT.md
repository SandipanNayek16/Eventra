# EVENTRA V5 final release audit

**Review date:** 2026-12-10
**Audited baseline:** `93b4a21881abb1dfa9587ff5281a521815453887`
**Decision:** Ready for local assignment review. Production deployment is not certified.

This review compares the repository with the supplied `Event Platform Hiring Assignment.pdf` and V5 completion request. It records local evidence and outstanding items separately. It is not an official hiring decision or score.

## Release summary

The assignment's primary workflows remain present. V5 completes typed landing page section editors, branded QR ticket PDFs, and organization-scoped registration analytics. It also bounds Cloudinary response streaming, attempts cleanup after orphaned upload records, and adds a total email execution deadline. The public event and private preview use the same landing renderer. Historical page content remains readable through backward-compatible configuration parsing; registration answers retain their form snapshot.

The local reviewer workflow is ready. The app was not deployed, external provider credentials were not available, and no demo video was recorded. Optional administrator, event gallery/video, advanced custom validation and participant file uploads are not implemented.

## Assignment requirement review

| Area | Result | Evidence and limits |
|---|---|---|
| Organization signup, login, session and tenant boundaries | Implemented; locally tested | E2E covers two organizations and unauthorized cross-organization reads/writes. Sessions use signed HttpOnly cookies; passwords are hashed. Email verification and password reset are absent. |
| Organization dashboard | Implemented; locally tested | Dashboard counts, event groups and activity are covered by route/browser review. |
| Event creation and management | Implemented; locally tested | Event details, timezone, ticket categories, page/form editing, publish state, cancellation, participant management and CSV export are present. Hosted Cloudinary behavior was not provider-tested. |
| Landing page builder | Implemented; locally E2E tested | Three-panel editor, three distinct templates, viewport controls, drag and keyboard reorder, undo/redo, autosave, typography, structured sections and shared preview/public renderer. |
| Structured landing sections | Implemented; locally E2E tested | Schedule, speakers, sponsors, FAQs, highlights, venue and contact support typed item editing, ordering, duplication, removal, visibility and layout controls. Section image references use organization ownership and published-media checks. |
| Dynamic registration form | Implemented; locally E2E tested | Nine field types, required validation, options, field ordering and published-form snapshots. Advanced min/max rules and participant file uploads are absent. Historical responses remain tied to their original form snapshot. |
| Ticket capacity and concurrent registration | Implemented; SQLite E2E tested | Event and category capacity are reserved transactionally; competing requests for the final place were exercised. PostgreSQL and multi-instance concurrency were not tested. |
| Publishing and public registration | Implemented; locally E2E tested | Publication snapshots presentation/form data; capacity remains live. Tests cover invalid submissions, form changes during registration, idempotent recovery, closed/unpublished events and capacity limits. |
| Attendees, email and CSV | Implemented; locally tested | Paginated/searchable attendee data, historical answers, retry handling and formula-safe CSV. SMTP messages were captured locally. Resend delivery was not externally tested. |
| QR ticket bonus | Implemented; locally E2E tested | Confirmation preview, copy/print actions and a branded PDF use the registration-time snapshot and an opaque QR reference. The verifier returns validity only and is rate-limited. The reference is a bearer capability; keep it private. |
| Registration analytics bonus | Implemented; locally E2E tested | Real event-scoped registration rows, date presets/custom ranges, timezone buckets, ticket mix, capacity utilization, remaining seats and recent activity. Cross-organization access is tested. |
| Platform administrator bonus | Not implemented | No platform-level activation/deactivation, takedown or administrative audit interface. |
| Gallery, video and file-upload bonuses | Not implemented | No event-wide gallery, promotional video, or participant document upload. Structured sections support individual secure images. |
| Assignment documentation and demo | Partially complete | README, setup, reviewer accounts, compliance, deployment and a 3–5 minute recording script are documented. The actual demo video is not supplied. |

The source of this checklist is the assignment PDF, not instructions embedded in screenshots. See [assignment compliance](ASSIGNMENT_COMPLIANCE.md) for the longer feature mapping.

## V5 implementation details

- **Media proxy:** Cloudinary responses are streamed with an 8 MB ceiling, including responses without `Content-Length`; oversized responses are rejected and the stream is cancelled. Existing timeout, redirect, hostname, authorization and private-cache controls remain in place.
- **Upload cleanup:** if a remote Cloudinary upload succeeds but its database row cannot be saved, EVENTRA attempts destruction using the newly uploaded asset's owner-scoped identifier. Cleanup errors are redacted. Operators have a documented dry-run-first reconciliation approach.
- **Email lifecycle:** SMTP/Resend execution has a total deadline; SMTP timeout closes the transport; Resend retries use an idempotency key. Local SMTP capture remains functional. SMTP cannot promise exactly-once delivery after an ambiguous acknowledgement.
- **Structured page content:** seven typed section kinds include bounded item counts, stable item IDs, safe URLs, backwards-compatible parsing, authenticated image upload and publication references.
- **Tickets:** PDF generation uses `pdf-lib` and QR generation uses `qrcode`. The confirmation route and PDF are no-store/no-referrer. Standard PDF fonts transliterate characters outside their printable range, so names in unsupported scripts may lose characters in the downloaded PDF.
- **Analytics:** the chart query is bounded to 100,000 rows and reports truncation; all-time capacity metrics use a database count rather than an animation or chart sample. Event dates are bucketed in the configured IANA timezone.
- **Runtime:** tested with Node.js 24.11.1. The declared minimum is Node.js 22.16.0 for the built-in SQLite backup API.

## Verification evidence

Checks below ran locally on 2026-12-10. E2E and migration tests use isolated SQLite databases; the demo and development databases were not reset or synchronized.

| Check | Observed result |
|---|---|
| `npm ci` | Passed; installed 510 packages and reported zero vulnerabilities. npm emitted an ESLint 9 deprecation notice. |
| `npm run db:generate` | Passed; Prisma Client 6.19.3 generated. |
| `npm run lint` | Passed. |
| `npm run typecheck` | Passed. |
| `npm run test` | Passed: 63 tests across 16 files. |
| `npm run test:e2e` | Passed: 9/9 tests on a uniquely named SQLite database. Coverage includes two-organization isolation, final-seat concurrency, field types, structured sections, publication, PDF/QR, analytics, email capture and mobile/desktop browser review. |
| Targeted builder capture rerun | Passed: 1/1; regenerated settled desktop/mobile analytics screenshots after the full suite. |
| Targeted ticket visual rerun | Passed: 1/1 after improving Print button contrast; refreshed the confirmation/ticket screenshot. |
| Browser route/viewport audit | Passed: 121 observations across the existing 11-route/11-viewport matrix; analytics also has explicit desktop and mobile assertions and screenshots. |
| `npm run build` | Passed; optimized Next.js 16.5.1 build includes the analytics, ticket download and QR verification routes. |
| `npm run db:migration-fixtures` | Passed; populated historical fixture verified and all nine migrations applied/status-checked against a separate fresh fixture. |
| `npx prisma validate` | Passed. |
| `npm audit --audit-level=moderate` | Passed; zero vulnerabilities. |
| `npm run screenshots:docs` | Passed; generated five optimized README captures in [`docs/screenshots`](screenshots/). |
| Production-build smoke | Passed against local `next start` with GET-only requests to `/`, the demo public event and its public API (HTTP 200 each). It was not an external deployment. |
| SMTP capture | Passed in E2E using the loopback-only sandbox. This verifies local capture, not external delivery. |

The final captures show the desktop analytics metrics settled into one row and the mobile metrics in two columns. The dashboard and public marketing pages are also included in the README screenshots. Full WCAG/assistive-technology testing, Lighthouse/Core Web Vitals, physical-device GPU testing and sustained load testing were not run.

## Security and data review

- Authenticated organization routes resolve the session server-side and scope event/media records by organization. The E2E suite attempts cross-organization access.
- API input and route data use Zod validation before event or registration data is changed. Secrets stay server-side; the browser receives no provider credentials.
- Event/category seat counters and registration inserts are in one database transaction. The final-seat race was tested against SQLite.
- Published forms and registration answers are versioned/snapshotted so later edits do not rewrite historical responses.
- CSV exports quote values and neutralize spreadsheet formula prefixes.
- Ticket QR payloads contain only a random reference. The validity endpoint does not return participant details. A ticket URL/reference grants access to that ticket and must not be logged or shared publicly.
- Protected production routes require a trusted ingress address header configured through `TRUSTED_PROXY_IP_HEADER`; the ingress must overwrite it and block direct origin access.
- NPM reported no known moderate-or-higher dependency issues at verification time. This does not constitute a penetration test.

## Outstanding risks and release limits

1. **Hosting:** no live deployment, PostgreSQL migration/data transfer, multi-instance test, restore drill or production ingress verification was performed. SQLite is appropriate for local review but not the documented multi-instance target.
2. **Providers:** Cloudinary upload/delete and Resend delivery were not exercised with real credentials. The SMTP test target was local.
3. **Reliability:** SMTP's ambiguous-delivery duplicate risk remains; Cloudinary orphan cleanup is best-effort, with operator reconciliation documented.
4. **Feature gaps:** platform administrator, event-wide image gallery, promotional video, custom min/max validation and registration file uploads remain absent.
5. **Accessibility/performance:** no full WCAG audit, screen-reader testing, Core Web Vitals measurement or sustained load/performance benchmark was run.
6. **Submission material:** a demo recording is not available. The recording script is in [DEMO_SCRIPT.md](DEMO_SCRIPT.md).
7. **Historical database:** V3 documentation records that an earlier diagnostic reset `prisma/dev.db`, and those former records could not be restored. V5 did not touch `dev.db`, `demo.db` or production data.

## Illustrative rubric estimate

This is an engineering estimate, not an official hiring score. The assignment rubric is subjective and reserves bonus credit; an evaluator may score differently, particularly due to the missing demo video and unfinished optional features.

| Rubric category | Estimated range |
|---|---:|
| Core functionality | 35–38 / 40 |
| Landing/form builder | 17–19 / 20 |
| Security | 8–9 / 10 |
| Code quality | 8–9 / 10 |
| Database | 8–9 / 10 |
| UX | 4–5 / 5 |
| Documentation/Git | 3–4 / 5 |
| **Estimated base subtotal** | **83–93 / 100** |
| Optional bonus features | **6–9 / 10** |

The estimate recognizes the completed QR ticket, analytics and structured-page features. It does not award full bonus credit for the absent administrator, gallery/video, file uploads and advanced validation. Missing video and hosted deployment/provider evidence also limit confidence.

## Reviewer and deployment notes

The fictional local reviewer accounts are `reviewer@eventra.demo` and `second@eventra.demo`, both using `Eventra-Demo-Only-2026!`. They are for local review only. Follow [README setup](../README.md) and [the demo walkthrough](DEMO_SCRIPT.md). The application has not been deployed; see [deployment requirements](DEPLOYMENT.md) before choosing a host.

Related records: [test results](TEST_RESULTS.md), [security audit](SECURITY_AUDIT.md), [production readiness](PRODUCTION_READINESS.md), and [implementation status](../IMPLEMENTATION_STATUS.md).
