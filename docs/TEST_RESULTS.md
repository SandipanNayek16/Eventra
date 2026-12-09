# EVENTRA V3 test results

**Verification date:** 2026-12-09<br>
**Environment:** local Windows checkout, SQLite, Chromium; production build served separately for smoke checks.

| Check | Result |
|---|---|
| `npm run db:seed` | Passed twice; reviewer and tenant-isolation demo accounts populated in isolated `prisma/demo.db`. |
| `npm run lint` | Passed. |
| `npm run typecheck` | Passed. |
| `npm run test` | Passed: 7 files, 30 tests. |
| `npm run build` | Passed: optimized Next.js production build. |
| `npm run test:e2e` | Passed: 9 tests in the final full run. |
| Responsive browser audit | Passed: 121 observations (11 routes × 11 viewports, 320×568 to 2560×1440); zero overflow, visible unlabeled controls, browser errors, failed HTTP responses, or non-abort failed app requests. |
| Local browser measurements | Median response-start 57 ms, DOMContentLoaded 73 ms, and 7,524 transferred resource bytes per observation. These are local synthetic measurements, not field/Core Web Vitals. |
| Prisma validation | Passed. |
| Fresh SQLite migration test | Passed: all 8 migrations applied to a new isolated DB; migration status up to date. |
| `npm audit --audit-level=moderate` | Passed: 0 vulnerabilities. |
| Production server smoke | Passed: homepage, seeded public event, and public event API returned HTTP 200 from `next start`. |
| `git diff --check` | Passed; only Windows line-ending notices. |

## Browser evidence

Playwright captures and the generated gallery are under `outputs/eventra-production-audit/` on the local checkout. The directory is ignored by Git; the committed visual test regenerates the artifacts. This is not a real-device or hosted-browser certification.

## Limits

No PostgreSQL/Neon instance or hosted deployment was used. Resend and Cloudinary credentials were unavailable, so external email and media providers were not verified. No Lighthouse, field Web Vitals, real-device GPU, screen-reader, full WCAG, or sustained load assessment was run.

See [the final V3 audit](V3_FINAL_RELEASE_AUDIT.md) for finding-by-finding evidence and known risks.
