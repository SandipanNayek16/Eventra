# Testing and verification

Current results are in [TEST_RESULTS.md](TEST_RESULTS.md); issue evidence and limitations are in [V4_FINAL_RELEASE_AUDIT.md](V4_FINAL_RELEASE_AUDIT.md).

```bash
npm ci
npm run db:generate
npm run lint
npm run typecheck
npm run test
npm run build
npm run test:e2e
npm run db:migration-fixtures
npx prisma validate
npm run db:migrate:status
npm audit --audit-level=moderate
```

Playwright creates a unique `prisma/eventra-e2e-<uuid>.db` with exclusive-create semantics on each run. The reviewer seed uses `prisma/demo.db`; E2E never resets or connects to `dev.db`, `demo.db`, or shared `test.db`. Install Chromium with `npx playwright install chromium` before first use. Locally, start `npm run email:sandbox` in another terminal before E2E; GitHub Actions starts and readiness-checks the same loopback-only service in its E2E step. Tests capture `.eml` files under ignored `work/email-captures/` and do not send externally.

`npm run db:migration-fixtures` creates an isolated populated SQLite fixture, applies the migrations and checks historical rows and timestamps. It intentionally leaves that fixture in `prisma/` for auditability.

Local SQLite/Chromium checks do not verify hosted PostgreSQL, external Resend or Cloudinary, full WCAG, screen-reader behavior, field Web Vitals, or real-device performance.
