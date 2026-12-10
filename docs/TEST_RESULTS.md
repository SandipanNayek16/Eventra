# EVENTRA V6 test results

**Verification date:** 2026-12-10
**Environment:** Windows local checkout, Node.js 24.11.1, SQLite, Playwright Chromium. E2E, migration, and production smoke data used isolated databases.

| Check | Observed result |
|---|---|
| `npm ci` | Passed earlier in this release cycle: 510 packages installed; npm reported zero vulnerabilities. |
| `npm run db:generate` | Passed; Prisma Client generated. |
| `npm run lint` | Passed after V6 implementation and demo script changes; later edits were documentation only. |
| `npm run typecheck` | Passed after V6 implementation. |
| `npm run test` | Passed: 72 tests across 16 test files. |
| `npm run build` | Passed: optimized Next.js 16.5.1/Turbopack production build, using `NEXT_PUBLIC_APP_URL=http://127.0.0.1:3200` for the isolated loopback smoke. |
| `npm run test:e2e` | Passed: 9/9 in 1.7 minutes. Includes builder/form/gallery/video/custom-validation flow, mobile builder, registration and ticket security, analytics, tenant isolation/final-seat contention and the visual audit. |
| Responsive/route browser audit | Passed: 121 route/viewport observations across 11 viewport widths (320–2560 px); assertions found no horizontal overflow, unlabeled visible controls, browser errors, failed app responses or failed app requests. |
| `npm run db:migration-fixtures` | Passed: historical populated fixture compatibility and all 10 migrations on a separate fresh isolated SQLite database. |
| `npx prisma validate` | Passed. |
| `npm audit --audit-level=moderate` | Passed: zero moderate-or-higher vulnerabilities reported. |
| `npm run smoke:production` | Passed against a local `next start` and a new isolated database. Signup, publish, registration, SMTP capture, confirmation, PDF download, QR verification/token separation, analytics API and mobile width checks passed. It is not a hosted deployment. |
| `npm run screenshots:docs` | Passed: generated 5 compressed WebP README captures from application screenshots. |
| `npm run demo:record` | Passed: produced a captioned 207.32-second (3m27s) WebM using a local production server and unique database; sample PDF ticket saved under ignored outputs. Silent capture; no voice-over. |
| PDF visual review | Passed locally: production-smoke ticket inspected as rendered PNG; QR is visible and attendee/event/ticket content remains within the page. Indic, accented Latin and long-text fixtures are covered by PDF tests. Poppler emitted nonfatal missing display-font diagnostics for Symbol/ArialUnicode; visual output was reviewed. |
| Local SMTP capture | Passed: email sandbox accepted and captured the registration confirmation. No external delivery claim. |

## Feature-level test coverage

- Separate QR verification, private confirmation and PDF download tokens; a QR token cannot retrieve confirmation details or authorize a PDF. Cancellation invalidates verification while historical data remains available to an authorized attendee.
- PDF ticket generation for English, Bengali, Hindi and accented Latin identity text, plus long event/venue/ticket values and QR layout.
- Invalid/missing/noncanonical QR origins and the production-only loopback exception.
- Valid, missing legacy and malformed registration presentation snapshots through shared resolution.
- Analytics date ranges, event-timezone grouping, tenant scope and the accessible “View chart data” table.
- Gallery/video schema and URL validation, editor controls, preview/public shared rendering, mobile layout and lightbox keyboard interactions.
- Advanced text length, number range, date range and checkbox count rules in preview, public form and API validation.
- Two-organization isolation and simultaneous requests for the last available ticket on SQLite.

## Evidence and limitations

Production smoke captures and the ticket PDF are under `outputs/eventra-production-smoke-2026-12-09T23-40-26-429Z-5ee6ec9b-aa7a-47d2-a964-7b76eb9c9372/`. The captioned demo video is in `docs/demo/`; its generated ticket is in `outputs/eventra-demo-v6/`. README images are in `docs/screenshots/`. `npm run test:e2e` writes route checks and screenshots under `outputs/eventra-production-audit/`.

No hosted provider or production environment was tested. Cloudinary upload/delete and Resend delivery were not verified with real credentials. The local production smoke intentionally tests without Cloudinary and uses the local email sandbox. PostgreSQL migration/concurrency, multi-instance behavior, restore readiness and trusted hosted ingress remain unverified. Full WCAG/assistive-technology, Lighthouse/Core Web Vitals, physical-device GPU, and sustained-load tests were not run. The generated recording has captions but no voice-over.

The V6 tests used unique isolated SQLite paths. They did not reset, delete or synchronize shared `prisma/dev.db` or `prisma/demo.db`. Historical V3 audit records an earlier diagnostic reset of `dev.db`; those prior records were unrecoverable.
