# EVENTRA test results

**Verification date:** 2026-12-09
**Environment:** Local Windows checkout, SQLite, Playwright Chromium. No hosted provider or deployment was used.

| Command/check | Result |
|---|---|
| `npm run lint` | Pass, no lint warnings. |
| `npm run typecheck` | Pass. |
| `npm run test` | Pass: 2 files, 7 tests. |
| `npm run build` | Pass: optimized Next.js production build. |
| `npm run test:e2e` | Pass: 6 tests, including builder desktop/mobile, event publish/registration, tenant isolation, capacity races, idempotency, media, pagination/CSV and screenshots. |
| Browser route sweep | Pass: 110 observations across 11 widths; 0 application HTTP failures, failed app requests, page errors or visible unlabeled controls. |
| `npm audit --audit-level=moderate` | Pass: 0 vulnerabilities. |
| `npx prisma validate` | Pass. |
| `npm run db:migrate:status` | Pass: four SQLite migrations, DB up to date. |

The E2E setup resets only `prisma/test.db`. It does not reset `prisma/dev.db`. The route screenshots are stored under `outputs/eventra-production-audit/screenshots/`; the builder-specific screenshots are in `outputs/eventra-builder-review/`.

## Route audit measurements

The visual audit checks 10 major routes at 11 viewports: 320×568, 375×667, 390×844, 430×932, 768×1024, 1024×768, 1280×720, 1366×768, 1440×900, 1920×1080 and 2560×1440. It records viewport/content width, resource transfer estimates, image load counts and unlabeled visible controls. This is not a Lighthouse/Core Web Vitals or real-device performance measurement.

## Notes

- The browser console no longer shows the `THREE.Clock` deprecation warning after pinning Three.js to 0.182.0, compatible with the installed React Three Fiber 9 peer range.
- Playwright logs a signup hydration attribute diff during screenshots because its screenshot routine temporarily makes text carets transparent; the route sweep recorded zero page errors. This is a test-capture artifact, not a tested production browser matrix.
- Live email send/retry, Cloudinary, PostgreSQL, Neon, hosted Vercel, full screen-reader/WCAG, Lighthouse and real-device GPU behavior were not verified.

See [the full remediation audit](INDEPENDENT_AUDIT_REMEDIATION.md) and [visual gallery](../outputs/eventra-production-audit/index.html).
