# Testing and verification

Verified on 2026-12-09 against local Next.js and SQLite:

- Organization signup and signed session: passed.
- Event creation, publishing and public event read: passed.
- Attendee registration and confirmation page: passed.
- Event capacity was enforced on the next registration attempt: passed.
- Participant search and CSV export: passed.
- Cross-organization event access returned 404: passed.
- Production-build smoke flow through signup, event creation, publish, public registration, confirmation, capacity enforcement and tenant isolation: passed.
- `npm run test`: passed, 7 unit cases for answer validation and CSV formula handling.
- `npm run test:e2e`: passed, 6 Playwright tests covering builder/template/history behavior, registration, tenant isolation, invalid and closed/unpublished flows, three 20-request concurrency scenarios, and visual route checks.
- `npm run typecheck`: passed.
- `npm run lint`: passed.
- `npm run build`: passed.
- `npx prisma validate`, `npm run db:generate`, and `npm run db:push`: passed.
- `npm audit`: zero vulnerabilities after pinning patched Prisma config transitive dependencies.
- Responsive browser review: 110 checks across ten major routes and all eleven assignment viewports (320×568 through 2560×1440). No overflow, failed app responses/requests, browser page errors, or visible unlabeled controls were reported. Screenshots at 1440×900 and 390×844 are in `outputs/eventra-production-audit/screenshots/`.
- Production marketing performance smoke check: local production build at 1440 px reported 808 ms LCP, 0.0000 CLS, and 474,283 same-origin transferred bytes; at 390 px reported 120 ms LCP, 0.0000 CLS, and 221,370 same-origin bytes. These local measurements exclude cross-origin image transfer sizes and are not a hosted-user baseline. INP and Lighthouse were not measured.
- Resend provider delivery: not verified because no provider credentials were supplied; local fallback was observed.

Playwright resets and uses `prisma/test.db`; it does not touch the developer database at `prisma/dev.db`. Install Chromium with `npx playwright install chromium` before the first run. The production smoke flow was an additional one-off check separate from this suite.

Resend delivery and Cloudinary production upload are not verified without provider credentials. Rate limiting is process-local; multi-instance deployments need a shared rate-limit store. SQLite is baselined; PostgreSQL migrations remain a separate deployment task. Automated tests do not substitute for hosted/provider-specific verification or a full WCAG audit. See `docs/TEST_RESULTS.md` and `docs/PRODUCTION_READINESS.md`.
