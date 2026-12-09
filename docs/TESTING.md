# Testing and verification

Current local results are recorded in [TEST_RESULTS.md](TEST_RESULTS.md). The checked run on 2026-12-09 passed lint, typecheck, 23 unit tests, production build, 6 Playwright tests, Prisma validation, 7-migration status, and `npm audit --audit-level=moderate` (zero vulnerabilities).

## Commands

```bash
npm ci
npm run db:generate
npm run lint
npm run typecheck
npm run test
npm run build
npm run test:e2e
npx prisma validate
npm run db:migrate:status
npm audit --audit-level=moderate
```

Playwright resets and uses `prisma/test.db`; it does not reset `prisma/dev.db`. Install Chromium with `npx playwright install chromium` before the first run. The visual suite captures 10 major routes across 11 viewport sizes; evidence is under `outputs/eventra-production-audit/` and `outputs/eventra-builder-review/`.

Local SQLite/Chromium checks do not verify hosted PostgreSQL, Resend, Cloudinary, WCAG conformance, production performance or real device behavior.
