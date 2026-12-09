# EVENTRA production readiness

**Decision:** Ready for local assignment review. A public production release is not certified.

## Verified locally

| Area | Status |
|---|---|
| Clean install, lint, typecheck | Passed; run `npm run db:generate` after `npm ci`. |
| Unit tests | 23 tests passed across 5 files. |
| Production build | Passed. |
| Playwright E2E | 6 tests passed, including builder, public registration, tenant checks and final-seat concurrency. |
| Responsive browser sweep | 110 observations across 10 routes and 11 viewport sizes; no recorded app errors or visible unlabeled controls. |
| SQLite migrations | 7 tracked migrations; local database up to date. |
| Dependency audit | `npm audit --audit-level=moderate`: 0 vulnerabilities. |

## Not production-verified

- PostgreSQL/Neon schema migration, data transfer, pooling and concurrency behavior.
- Vercel or other hosted deployment, HTTPS/proxy configuration, backups, monitoring and restore procedures.
- Resend email delivery, bounce/webhook handling and provider-side idempotency behavior.
- Cloudinary upload and durable media delivery.
- Full WCAG 2.2 AA, screen-reader and real-device review; Lighthouse/Core Web Vitals and production load testing.

## Incomplete scope

The builder has curated independent heading/body font controls and shared preview/public rendering. Landing page copy sections remain mostly text-based; full typed schedule, speaker, sponsor, FAQ, venue and contact editors plus multi-image gallery/video are still incomplete. QR ticket download, real analytics charts, reviewer seed credentials and platform administrator are also not implemented. The assignment's core event creation, builder, form, publishing and registration paths are locally exercised; bonus scope is not complete.

See [the full remediation audit](INDEPENDENT_AUDIT_REMEDIATION.md) and [actual test results](TEST_RESULTS.md).
