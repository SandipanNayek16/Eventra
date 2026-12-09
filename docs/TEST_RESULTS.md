# EVENTRA test results

**Verification date:** 2026-12-09
**Environment:** Local Windows checkout, SQLite, Chromium. No hosted services were used.

| Check | Result |
|---|---|
| `npm ci` | Passed; clean dependency install. Prisma Client must then be generated explicitly with `npm run db:generate`. |
| `npm run lint` | Passed. |
| `npm run typecheck` | Passed. |
| `npm run test` | Passed: 5 files, 23 tests. |
| `npm run build` | Passed: optimized Next.js production build; all app and API routes compiled. |
| `npm run test:e2e` | Passed: 6 Playwright tests, including builder workflows, registration, tenant access, idempotency, concurrency and route screenshots. |
| Browser route sweep | Passed: 110 route/viewport observations; no app HTTP failures, failed app requests, page errors, or visible unlabeled controls. |
| `npx prisma validate` | Passed. |
| `npm run db:migrate:status` | Passed: 7 SQLite migrations found; local development DB is up to date. |
| `npm audit --audit-level=moderate` | Passed: 0 vulnerabilities reported. |
| `git diff --check` | Passed; Git printed only expected Windows line-ending notices. |

## Browser evidence

The visual route sweep covers 10 major routes at 11 assignment viewport sizes from 320×568 through 2560×1440. Screenshots and the HTML gallery are in `outputs/eventra-production-audit/`; builder screenshots are in `outputs/eventra-builder-review/`. This is local browser evidence, not a real-device or hosted-browser certification.

The sweep records layout width, image loading and visible control labels. It is not Lighthouse, Core Web Vitals field data, a screen-reader review, or a full WCAG audit. Browser traces may include expected cancellation of lazy hero chunks when navigation moves to the next route.

## Important limits

- No PostgreSQL/Neon instance or production deployment was configured or tested.
- Resend and Cloudinary were not configured; external email delivery and production media storage remain unverified.
- No Lighthouse, real-user field metrics, sustained load test, or target-device GPU profiling was run.
- `npm ci` and `npm run db:generate` are both required for a reproducible local setup in this checkout.

See [the remediation audit](INDEPENDENT_AUDIT_REMEDIATION.md) and [the visual gallery](../outputs/eventra-production-audit/index.html).
