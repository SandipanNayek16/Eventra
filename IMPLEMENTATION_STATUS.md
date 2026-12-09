# Implementation status

Updated: 2026-12-09

| Area | Status | Evidence / limitation |
|---|---|---|
| Marketing site and motion | Implemented | Responsive 3D hero, scroll story, typography and motion fallbacks. Route sweep captured desktop/mobile and intermediate sizes. |
| Authentication and organizations | Implemented; local E2E tested | Hashed passwords, signed sessions, cross-organization access tests. Email verification/password reset are absent. |
| Event creation and timezone | Implemented; locally tested | Event-local datetime parsing/storage and IANA timezone selector; DST cases have unit coverage. |
| Dashboard and event management | Implemented; local E2E tested | Event CRUD, participant filters, paginated responses and CSV. Analytics charts remain absent. |
| Landing page builder | Core implemented; typed content partial | Three-panel builder, templates, shared public/preview renderer, drafts/history, keyboard reorder, curated heading/body typography. Typed schedule/speaker/sponsor/FAQ/venue/contact editors and media collections remain incomplete. |
| Dynamic form builder | Implemented; local E2E tested | Nine field types, required validation, canonical identity roles, persisted snapshots and historical answers. Registration file-upload field is absent. |
| Tickets, publishing and registration | Implemented; SQLite tested | Versioned presentation snapshots, stale-save protection, idempotent registration and atomic capacity reservations. PostgreSQL concurrency is not verified. |
| Email and confirmation | Implemented; provider unverified | Lifecycle states, retry/recovery endpoint and private minimal confirmation page. No live Resend verification. |
| Security and rate limiting | Local checks passed | Tenant-scoped operations, validated inputs, trusted proxy header opt-in, database-backed limits. Hosted ingress behavior is not verified. |
| Quality checks | Passed locally | Lint, typecheck, 30 unit tests, production build, all 9 E2E scenarios across the full run and visual rerun, Prisma validation, 8 fresh SQLite migrations, npm audit with no vulnerabilities. |
| Responsive review | Passed with limits | 121 observations across 11 routes and 11 viewport widths; no detected overflow, unlabeled visible controls, browser errors, or failed application requests. This is not a full accessibility or device-lab audit. |
| Reviewer demo | Implemented; locally tested | Idempotent `npm run db:seed` creates fictional organization accounts and sample event/registration data in isolated `prisma/demo.db`. |
| Production deployment | Not deployed | Production build server smoke passed locally. No hosted database, hosting, Cloudinary or Resend configuration was available. |

## Remaining features

- Structured typed landing-page content and multiple image/video gallery.
- Downloadable QR tickets and database-derived analytics charts.
- Optional platform administrator.
- PostgreSQL migration/data transfer, live provider verification and hosting.
- Full WCAG/screen-reader, Lighthouse/Core Web Vitals and production load testing.

See [assignment compliance](docs/ASSIGNMENT_COMPLIANCE.md), [V3 final audit](docs/V3_FINAL_RELEASE_AUDIT.md), and [test results](docs/TEST_RESULTS.md). Note that `prisma/dev.db` was reset during audit; its previous local data had no backup. Use the separately seeded reviewer DB or recreate development data.
