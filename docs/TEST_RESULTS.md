# EVENTRA test results

**Run date:** 2026-12-09. All automated tests used local resources. Playwright resets `prisma/test.db`; it does not reset the developer database `prisma/dev.db`.

## Commands

| Command | Result |
|---|---|
| `npm ci` | Passed after stopping the running dev server; 0 vulnerabilities. npm emits ESLint peer-range override warnings (details below). |
| `npm ls --depth=0` | Completed; three extraneous install-tree entries remain: `@emnapi/runtime`, `@img/sharp-wasm32`, and `tslib`. |
| `npm outdated` | Reports available patch/minor updates and newer major releases; no untested major upgrades were applied. |
| `npm run lint` | Passed (ESLint) |
| `npm run typecheck` | Passed (`tsc --noEmit`) |
| `npm run test` | Passed: 7 Vitest tests in 2 files |
| `npm run test:e2e` | Passed: 6 Playwright tests; final run approximately 1 minute |
| `npx playwright test e2e/visual-audit.spec.ts` | Passed: 110 route/viewport checks after correcting expected lazy-chunk navigation cancellations in the audit harness. |
| `npm run build` | Passed: optimized Next.js production build |
| `npm audit --audit-level=moderate` | Passed: 0 reported vulnerabilities |
| `npx prisma validate` | Passed |
| `npx prisma migrate deploy` | Passed on an empty disposable SQLite database with the new baseline migration |
| `npx prisma migrate status` | Up to date on the baselined local development DB and disposable migrated DB |

## End-to-end coverage

- Builder: three templates, all required sections and dynamic field types, option/required editing, preview/public renderer parity, save/recovery, undo/redo, drag/keyboard reorder, publish, and historical answers.
- Public registration: valid registration, confirmation, duplicate, capacity, closed/unpublished state, date window, malformed form, invalid name/email/phone/number/date/choice/ticket, and undeclared answer rejection.
- Security: two organizations; foreign event read/update/delete/publish/participants/CSV requests; dashboard visibility; anonymous protected endpoints; signup duplicate, wrong password, logout/session; owner and foreign media access; SVG rejection.
- Concurrency: 20 concurrent requests for one remaining ticket in a category; 20 concurrent requests for one remaining event seat while the category has spare capacity; 20 registrations split across two categories. Result counts and persisted counters matched the expected totals.
- Browser visuals: all ten major routes checked at all eleven assignment viewports (110 checks): 320×568, 375×667, 390×844, 430×932, 768×1024, 1024×768, 1280×720, 1366×768, 1440×900, 1920×1080, and 2560×1440.

The route sweep reported zero horizontal overflow, app HTTP errors, unexpected failed app requests, page exceptions, and unlabeled visible buttons/form controls. Six JavaScript chunk requests were aborted as the browser moved between routes; these were the intentionally lazy hero-scene chunks and are recorded separately. Screenshots are captured at 390×844 and 1440×900 for the ten routes; route checks include other viewport results. A custom label scan is not a full screen-reader or WCAG audit.

## Local production-build smoke

Started `next start` on port 3101 using a test-only SQLite database (`prisma/test.db`) and test-only signing secret. The flow passed signup 201, authenticated dashboard 200, event create 201, owner read 200, publish 200, public event read 200, registration 201, confirmation 200, participant list 200, and CSV 200. Marketing returned 200 at both desktop and mobile sizes with required response security headers. Local LCP was 844 ms desktop and 72 ms mobile; CLS was 0.0000 at both sizes. Public flows used actual application APIs and persistence. This is not a hosted deployment test.

At the end of the smoke run, the email-provider configuration check was false. No email delivery is claimed. Cloudinary delivery was not configured or exercised.

## Expected warnings and unperformed checks

- The browser emitted a Three.js deprecation warning (`THREE.Clock`; originating in the R3F integration). No application JavaScript errors occurred. Headless desktop WebGL also printed GPU `ReadPixels` driver warnings during browser capture; they did not appear in mobile and no user-facing error was observed.
- `npm ci` completes but reports peer-range overrides because ESLint 10 is accepted by `eslint-config-next` while bundled `eslint-plugin-import`, `eslint-plugin-jsx-a11y`, and `eslint-plugin-react` still declare support through ESLint 9. Lint passes with ESLint 10; the latest ESLint 9 line is marked unsupported by npm, so no downgrade was made.
- Playwright/Node printed a `NO_COLOR`/`FORCE_COLOR` environment warning. It does not affect the app.
- No live provider email, Cloudinary upload, live deployment, Lighthouse report, field INP, real-device testing, full WCAG audit, browser matrix beyond Chromium, or production PostgreSQL concurrency run was performed.
- GitHub `main` is pushed and contains one initial import commit. This verifies the repository is populated, but does not provide the progressive/meaningful history requested by the assignment.

See [the visual gallery and raw evidence](../outputs/eventra-production-audit/index.html) and [the security findings](SECURITY_AUDIT.md).
