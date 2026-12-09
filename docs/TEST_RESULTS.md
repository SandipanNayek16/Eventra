# EVENTRA V5 test results

**Verification date:** 2026-12-10<br>
**Environment:** local Windows checkout, Node.js 24.11.1, SQLite and Playwright Chromium. E2E and migration fixture databases were isolated under unique names.

| Check | Result |
|---|---|
| `npm ci` | Passed; 510 packages installed, zero vulnerabilities reported. ESLint 9 emitted a deprecation notice. |
| `npm run db:generate` | Passed; Prisma Client 6.19.3 generated. |
| `npm run lint` | Passed. |
| `npm run typecheck` | Passed. |
| `npm run test` | Passed: 16 test files, 63 tests. |
| `npm run build` | Passed: optimized Next.js 16.5.1 build. Manifest includes analytics, ticket download and verification routes. |
| `npm run test:e2e` | Passed: 9 tests. Two-organization access checks, final-seat concurrency, all seven structured section types, public/preview rendering, ticket PDF and verifier, analytics data, mobile builder and route sweep passed. |
| Targeted screenshot rerun | Passed: builder workflow 1/1; analytics desktop/mobile captures wait for the metric animation to settle and hide the development overlay. |
| Targeted ticket screenshot | Passed: registration/PDF workflow 1/1 after a contrast correction for the Print control. |
| Responsive browser audit | Passed: 121 observations across the existing 11-route/11-viewport matrix. Analytics also has explicit desktop and mobile assertions/captures. |
| `npx prisma validate` | Passed. |
| `npm run db:migration-fixtures` | Passed: populated historical fixture validated; nine migrations applied and status checked on a separate new SQLite fixture. |
| `npm audit --audit-level=moderate` | Passed: zero vulnerabilities reported. |
| Local SMTP capture | Passed in E2E; registration email was captured by a loopback-only SMTP server. This does not verify external delivery. |
| Production-build smoke | Local `next start` returned HTTP 200 for the homepage, reviewer public event, and public event API using GET-only requests against the untouched demo database. This is not a hosted deployment. |
| Screenshot captures | PNGs generated for ticket confirmation, analytics desktop/mobile, builders, and visual route sweep. Five optimized README WebP captures are in `docs/screenshots/`. |

## Evidence limits

No hosted provider or production environment was tested. Cloudinary and Resend credentials were unavailable. SQLite results do not establish PostgreSQL concurrency, multi-instance behavior, restore readiness or hosted ingress configuration. Full WCAG, assistive-technology, Lighthouse/Core Web Vitals, real-device GPU and sustained-load testing were not run. The demo seed was not rerun in V5; `demo.db` and `dev.db` were not modified.

Full audit details: [V5 final release audit](V5_FINAL_RELEASE_AUDIT.md). Historical V3/V4 audits remain available and unchanged.
