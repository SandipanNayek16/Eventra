# EVENTRA V7 test results

> Historical report. See the [current creative performance review](CREATIVE_PERFORMANCE_V3.md) and [production checks](PRODUCTION_VERIFICATION.md) for the December 12–13 revision.

**Verification date:** 2026-12-10
**Environment:** Windows local checkout, Node.js 24.11.1, SQLite, Playwright Chromium. E2E, migration-fixture and production-smoke data used isolated databases.

| Command | Actual result |
|---|---|
| `npm run lint` | Passed. |
| `npm run typecheck` | Passed. |
| `npm run test` | Passed: 76 tests across 17 test files. |
| `npm run build` | Passed: optimized Next.js 16.5.1/Turbopack production build. Includes `/api/tickets/download/[ticketDownloadToken]`. |
| `npm run test:e2e` | Passed: 9/9 in 1.7 minutes. Includes builder/form and mobile keyboard ordering, registration, lost-response recovery, tenant isolation, invalid/event-state checks, concurrent final-seat reservation and responsive route audit. The fresh-registration flow asserts that it does not issue a premature recovery lookup. |
| `npm run db:migration-fixtures` | Passed: populated historical SQLite fixture retained registrations/answers; all 11 migrations applied to a separate fresh isolated SQLite database and migration status was current. |
| `npm run smoke:production` | Passed on local production build with a unique isolated SQLite database and loopback SMTP sandbox. Registration, email acceptance by the sandbox, confirmation, PDF, QR verification, analytics and credential separation passed. This is not external email delivery or hosted verification. |
| `npx prisma validate` | Passed. |
| `npm audit --audit-level=moderate` | Passed: 0 vulnerabilities. |
| `npm run demo:record` | Passed: complete browser-only mutation workflow; WebM metadata verified as 184.56 seconds, 1920×1080, 35,099,722 bytes, one video track and no audio track. Zero browser console errors, HTTP errors, page errors or failed application requests. Local SMTP capture accepted the confirmation. |

## Coverage and boundaries

- E2E tests reject printed registration references and QR verification tokens for private confirmation/ticket access, while independent credentials authorize those routes.
- A newly generated idempotency key is not sent to the recovery endpoint before its registration POST; a persisted key after a lost response is still recovered on reload.
- Regression checks cover historical token initialization, idempotent response recovery, cancellation presentation, unsupported glyph preservation, ticket authorization, registration validation, tenant ownership, and SQLite final-seat concurrency.
- The browser suite includes desktop and mobile flows plus the viewport route audit. This is not a full WCAG/assistive-technology or physical-device audit.
- The local SMTP sandbox captures email; it does not send externally. Cloudinary and Resend were not tested with external credentials.
- PostgreSQL migration/concurrency, hosted proxy behavior, live deployment, persistent restore, load and independent penetration tests were not performed.
- E2E and local production smoke use unique SQLite files. No shared development or reviewer demo database was reset, deleted, overwritten or migrated.
- The captioned 3:04.56 recording visibly demonstrates the mandatory browser workflow. The prepared narration is not recorded audio; the file has no audio track.

Historical V6 results remain in [V6 final release audit](V6_FINAL_RELEASE_AUDIT.md); this document records the V7 final verification.
