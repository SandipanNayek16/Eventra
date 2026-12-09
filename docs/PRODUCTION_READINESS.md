# EVENTRA release readiness

**Decision:** ready for local assignment review; production release is not certified.

## Verified locally

| Area | Status |
|---|---|
| Lint and typecheck | Passed. |
| Unit tests | 30 tests passed across 7 files. |
| Production build | Passed. |
| End-to-end tests | All 9 cases passed across the complete run and isolated visual-sweep rerun. |
| Browser sweep | 121 route/viewport observations across 11 routes and 11 viewport widths; zero overflow, unlabeled visible controls, browser errors, or failed application responses. |
| SQLite migration path | All 8 migrations applied and status verified on a fresh isolated SQLite database. |
| Demo data | Idempotent seed passed twice against a dedicated database. |
| Dependency audit | `npm audit --audit-level=moderate`: 0 vulnerabilities. |
| Production runtime | Separately started built app; homepage, seeded public event, and its API returned HTTP 200. |

## Not production-verified

- PostgreSQL or multi-instance behavior. SQLite remains the reviewed database.
- Hosted deployment, persistent-volume configuration, backups and restore.
- Resend delivery/retry and Cloudinary production uploads; no provider credentials were supplied.
- GitHub Actions email recovery is committed but inactive until `EVENTRA_CRON_URL` and `CRON_SECRET` are configured.
- Full WCAG/screen-reader, Lighthouse/Core Web Vitals, real-device graphics and load testing.

## Incomplete features

Typed schedule/speaker/sponsor/FAQ/venue/contact editing, QR ticket download, real analytics charts, multi-image gallery/video, and platform admin remain unimplemented. The registration form and event builder core workflows, historical form/presentation snapshots, and CSV export are implemented and locally exercised.

## Local development database note

During the V3 audit, `prisma/dev.db` was reset by an incorrectly targeted diagnostic command. No backup copy was present in the checkout; its previous local data could not be restored. The schema is present, but that database's former records are lost. Reviewer data is available separately in `prisma/demo.db` after running `npm run db:seed`.

See [V3 final audit](V3_FINAL_RELEASE_AUDIT.md) and [actual test results](TEST_RESULTS.md).
