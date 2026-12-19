# Release verification

This pass checks the existing EVENTRA workflows using isolated local databases and a local SMTP capture. It makes no changes to production records.

## Repeatable checks

- `npm run db:verify:restore` creates a uniquely named SQLite database, applies migrations, backs it up, restores a copy and checks integrity, foreign keys, migration history and a synthetic record. The source and restored databases are removed afterward. The verified backup remains in the ignored `work/db-backups` directory.
- `npm run db:verify:postgres-local` runs the registration and tenant-isolation browser tests against an empty, uniquely named local PostgreSQL database. Set `EVENTRA_TEST_POSTGRES_URL` to a loopback URL whose database name is `eventra_test_` followed by 32 lowercase hexadecimal characters. The runner refuses nonempty databases and remote hosts. Create a fresh UTF-8 database for each run and remove it after reviewing the results.
- `npm run test:e2e -- e2e/accessibility.spec.ts` checks authentication and workspace pages with axe, reduced motion and hydration error monitoring.
- The capacity browser suite submits 24 simultaneous registrations for five seats and checks both event and ticket counts.

## Results

- Lint, type checking, production build and local production smoke passed.
- Vitest passed 85 tests across 20 files. Playwright passed 33 tests, with three opt-in evidence tests skipped.
- The isolated PostgreSQL suite passed six tests, including registration, tenant isolation and the 24-request capacity burst. Exactly five registrations succeeded.
- The SQLite backup/restore drill passed integrity, foreign-key and fixture checks.
- Three local production profiles recorded morph p95 values of 33.4 ms, 16.8 ms and 16.7 ms. Slow intervals above 25 ms were 22/190, 6/190 and 2/189. These measurements vary by run and include browser scheduling. GPU timer queries were unavailable.
- The local production smoke verified SMTP acceptance, ticket download, QR credential separation and analytics.

## Scope and remaining external checks

The local PostgreSQL drill exercises a real PostgreSQL server and the production Prisma schema. It does not establish hosted connection-pool behavior or multi-instance performance. The SMTP sandbox verifies message generation and acceptance locally. Production inbox receipt is recorded separately in [production verification](PRODUCTION_VERIFICATION.md).

Automated accessibility checks cover selected routes and cannot certify full WCAG compliance. Physical-device and screen-reader review, an independent penetration test, hosted load testing and provider-specific delivery to unrelated mailboxes remain external verification tasks. The optional platform administrator and private participant upload features remain outside the implemented scope.
