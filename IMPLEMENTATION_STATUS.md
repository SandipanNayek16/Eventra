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
| Quality checks | Passed locally | Clean install, lint, typecheck, 23 unit tests, production build, 6 Playwright tests, Prisma validation, 7 SQLite migrations, npm audit with no vulnerabilities. |
| Responsive review | Passed with limits | 110 observations across 10 routes and 11 viewport widths; this is not a full accessibility or device lab audit. |
| Production deployment | Not deployed | No PostgreSQL, hosting, Cloudinary or Resend configuration was available. |

## Remaining features

- Structured typed landing-page content and multiple image/video gallery.
- Downloadable QR tickets and database-derived analytics charts.
- Demo seed and reviewer credentials; optional platform administrator.
- PostgreSQL migration/data transfer, live provider verification and hosting.
- Full WCAG/screen-reader, Lighthouse/Core Web Vitals and production load testing.

See [assignment compliance](docs/ASSIGNMENT_COMPLIANCE.md), [audit remediation](docs/INDEPENDENT_AUDIT_REMEDIATION.md), and [test results](docs/TEST_RESULTS.md).
