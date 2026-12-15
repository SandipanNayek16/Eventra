# Selective motion refinement verification

**Date** 2026-12-15

**Revision** Local working tree based on `8740682b74e66a7a8da08fd0e313d746fafc3ad3`. Source and test changes remain uncommitted. The SHA-256 fingerprint of the sorted modified and untracked files under `src`, `e2e` and `scripts` is `d4950aa1fb7a262cf054b6f18f5d16674f9ee5e56c7c3595b76a772b185a6fdd`. The fingerprint includes each relative path, a null byte and its file contents.

| Check | Result |
| --- | --- |
| Lint and typecheck | Passed |
| Unit tests | 85 passed |
| Production build | Passed |
| Full browser suite | 28 passed, 2 skipped |
| Separate graphics simulation suite | 2 passed |
| Production smoke | Passed with isolated SQLite and loopback SMTP |
| Production profile | Passed locally |

The full suite skipped the opt-in evidence capture and hardware-only context-loss test. The separate simulation suite forced a renderer label and shader failure to exercise fallback behavior using the available browser renderer. This does not verify a physical GPU. The full development-server run also logged a React hydration warning showing a Playwright-injected `caret-color` style on the chart range input during screenshot capture.

## Local performance

| Measurement | Result |
| --- | --- |
| Cold opening completion from navigation | 1,293.9 ms |
| Cold scene first frame | 1,710.6 ms |
| Warm scene first frame | 501.3 ms |
| Morph p95 | 16.8 ms |
| Morph intervals above 25 ms | 4 of 190 |
| Cold JavaScript transfer | 466,993 bytes |
| Mobile workspace p95 | 16.7 ms |
| Registration p95 | 33.3 ms |

The profile used local Chromium and did not expose GPU timer queries. In a separate simulated-renderer sample at 25% capacity, Slosh Gauge and the static SVG fallback both measured 16.7 ms p95 over 20 intervals each. The SVG requires no WebGL context or continuous animation. The short browser samples include other page work and do not measure GPU execution cost. Physical-device and hosted performance remain unverified.

Before and after screenshots and recordings are in [motion-refinement-evidence](motion-refinement-evidence/). The after captures use an isolated local production build. Reproduce them with `node scripts/capture-motion-refinement.mjs` after building.

---

# Historical EVENTRA V7 test results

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
