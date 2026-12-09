# Testing and verification

Current results are in [TEST_RESULTS.md](TEST_RESULTS.md); issue evidence and limitations are in [V3_FINAL_RELEASE_AUDIT.md](V3_FINAL_RELEASE_AUDIT.md).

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

Playwright uses `prisma/test.db`; the reviewer seed uses `prisma/demo.db`. Do not point the E2E suite at a development or reviewer database. Install Chromium with `npx playwright install chromium` before first use. The visual suite captures 11 major routes at 11 viewports and writes local artifacts under `outputs/eventra-production-audit/` (ignored by Git).

Local SQLite/Chromium checks do not verify hosted PostgreSQL, Resend, Cloudinary, full WCAG, screen-reader behavior, field Web Vitals, or real-device performance.
