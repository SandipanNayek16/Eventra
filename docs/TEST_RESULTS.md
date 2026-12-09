# EVENTRA V4 test results

**Verification date:** 2026-12-10<br>
**Environment:** local Windows checkout, SQLite, Chromium; production build served by `next start` for smoke checks.

| Check | Result |
|---|---|
| `npm ci` | Passed; npm reported zero vulnerabilities. |
| `npm run db:seed` | Passed after Prisma Client generation; reviewer and tenant-isolation demo accounts populated in isolated `prisma/demo.db`, with a verified backup before schema sync. |
| `npm run lint` | Passed. |
| `npm run typecheck` | Passed. |
| `npm run test` | Passed: 9 files, 36 tests. |
| `npm run build` | Passed: optimized Next.js 16.5.1 production build. |
| `npm run test:e2e` | Passed: 9 tests. |
| Responsive browser audit | Passed: 121 observations (11 routes × 11 viewport configurations, 320×568 to 2560×1440); no overflow, visible unlabeled controls, browser errors, or failed application responses detected. |
| Prisma validation | Passed. |
| SQLite migration fixtures | Passed: populated historical fixture verified; all 9 migrations applied and status up to date in a separate unique fresh fixture. |
| `npm audit --audit-level=moderate` | Passed: 0 vulnerabilities. |
| Production server smoke | Passed: homepage, seeded public event, and public event API returned HTTP 200 from `next start`; disabled test hook returned 404. |
| Screenshot gallery | Passed: four optimized screenshots regenerated under `docs/screenshots/`. |

## Browser evidence

Playwright captures and the generated gallery are under `outputs/eventra-production-audit/` on the local checkout. The directory is ignored by Git; the committed visual test regenerates the artifacts. This is not a real-device or hosted-browser certification. Four compressed reviewer screenshots are included under `docs/screenshots/`.

## Limits

No PostgreSQL/Neon instance or hosted deployment was used. Resend, SMTP, and Cloudinary production credentials were unavailable, so external email delivery and Cloudinary upload behavior were not verified. The local SMTP capture sandbox accepted and captured E2E messages but did not deliver them externally. No Lighthouse, field Web Vitals, real-device GPU, screen-reader, full WCAG, or sustained load assessment was run.

See [the final V4 audit](V4_FINAL_RELEASE_AUDIT.md) for finding-by-finding evidence and known risks.
