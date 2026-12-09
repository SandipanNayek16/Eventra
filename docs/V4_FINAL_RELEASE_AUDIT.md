# EVENTRA V4 final release audit

**Review date:** 2026-12-10
**Decision:** ready for local assignment review; not certified for production deployment.
**Scope:** implementation and evidence in this checkout, including source review, SQLite fixtures, automated tests, and a local production build/runtime. This is not a hosted penetration test or a hiring score.

## Release verification

| Check | Observed result |
|---|---|
| `npm ci` | Completed; npm reported zero vulnerabilities. |
| `npm run lint` | Passed. |
| `npm run typecheck` | Passed. |
| `npm run test` | 36 tests passed in 9 files. |
| `npm run test:e2e` | 9 tests passed, including builder persistence, upload/media privacy, final-seat capacity contention, recovery-key limits, and the visual route/viewport sweep. |
| `npm run build` | Passed with Next.js 16.5.1 optimized production build. |
| `npx prisma validate` | Passed. |
| `npm audit --audit-level=moderate` | Zero vulnerabilities reported. |
| `npm run db:migration-fixtures` | Populated historical fixture passed; all 9 migrations were deployed and migration status was up to date on a separate fresh fixture. Both fixture databases were isolated under unique names. |
| Production runtime smoke | `next start` against the seeded reviewer DB returned 200 for `/`, `/event/northstar-design-weekend-demo`, and `/api/public/events/northstar-design-weekend-demo`. Disabled test hook returned 404. |
| Reviewer seed | Succeeded after Prisma Client generation; seed targets only `prisma/demo.db` and makes a verified backup before schema synchronization. |
| README captures | Four optimized WebP screenshots regenerated: marketing, dashboard, page builder, public event (18–56 KB each). |

The E2E visual sweep exercises 11 major routes across 11 viewport configurations (121 route/viewport observations from 320×568 through 2560×1440). The automated checks found no horizontal overflow, visible unlabeled controls, browser errors, or failed application responses in that sweep. It is not a device lab, screen-reader, or full WCAG audit.

## Findings and remediation evidence

| ID / severity | Root cause and affected files | Reproduction | Fix and regression coverage | Actual result / remaining limits |
|---|---|---|---|---|
| V4-01 / High | Upload code trusted MIME/signature and size without decoding; `src/app/api/uploads/route.ts`, `src/lib/image-upload.ts`. | Submit a truncated, malformed, oversized-dimension, or unsupported image payload. | Bounded multipart read, decode/format/dimension/pixel checks, WebP re-encode and metadata stripping; `src/lib/image-upload.test.ts`, upload E2E. | Unit and E2E suites passed. No hosted image provider was called. |
| V4-02 / High | Cloudinary's normal public URL would not enforce draft confidentiality; `src/app/api/media/[assetId]/route.ts`, `prisma/schema.prisma`, event/profile APIs. | Attempt to request an asset without owner auth or a published page reference; try saving arbitrary external media. | Stable organization-owned `MediaAsset`; owner or active-publication reference authorization; short-lived validated Cloudinary delivery, response cap, no redirects, `no-store`; arbitrary external URLs rejected on new writes. | Local upload/media E2E passed. Cloudinary signed-delivery path is source-reviewed only; no credentials. Previously downloaded copies cannot be recalled; cache behavior outside EVENTRA is not controlled. |
| V4-03 / High | Public event read and registration had separate fallback rules; `src/lib/publication.ts`, `src/app/api/public/events/[slug]/route.ts`, `src/app/api/public/events/[slug]/register/route.ts`. | Compare read and registration behavior for valid, missing legacy, malformed, unpublished, or cancelled snapshots. | Shared resolver; compatibility fallback only when snapshot is absent; malformed stored snapshot fails closed. `src/lib/publication-resolver.test.ts` plus registration E2E. | Resolver/unit and E2E suites passed. Historical edge coverage is fixture-based SQLite, not production data. |
| V4-04 / High | Recovery key hashes alone can be rotated to bypass per-key limits; recovery route and `.env.example`. | Repeat recovery with changing keys and without trusted production address configuration. | Global, event, key-hash limits, no-store, bounded buckets, trusted-address normalization and production fail-closed policy; E2E covers key rotation and lost-response recovery. | E2E passed. Hosted proxy overwrite/direct-origin behavior must be verified at deployment. |
| V4-05 / Medium | Three sequential mail sends could exceed the scheduler's previous HTTP budget; `.github/workflows/recover-registration-emails.yml`, `src/lib/email.ts`. | Run the configured recovery batch with bounded provider timeouts and inspect workflow request budget. | Provider timeout is 8 seconds, bounded batch of three uses limited concurrency and 90-second leases; scheduler timeout is 25 seconds with connect timeout. Loopback SMTP sandbox exercises actual SMTP transport; `.eml` output is generated. | Local capture accepted messages. External provider delivery, provider message IDs, bounces, and live scheduler execution remain unverified. |
| V4-06 / High | Shared SQLite paths and destructive reset conventions risked reviewer/development data; `scripts/database-safety.mjs`, `scripts/safe-prisma-command.mjs`, E2E setup and seed scripts. | Configure unsafe paths or start fixture/E2E initialization; examine target and backup before writes. | Path allowlist, exclusive unique fixture files, pre-sync verified online backups, no `--force-reset`; migration fixture checks populated historical rows. | Populated migration fixture and separate fresh nine-migration fixture passed. `prisma/dev.db` was not touched in V4. |

## Requirement status

| PDF module | Status |
|---|---|
| 1. Organization registration & authentication | Implemented; local tenant-isolation E2E passed. Email verification/password reset absent. |
| 2. Organization dashboard | Implemented; local route/viewport audit passed. |
| 3. Event creation | Implemented; local CRUD/media checks passed. Multiple image gallery/video are bonus and absent. |
| 4. Landing page builder | Core implemented and locally exercised. Templates, customization, preview, drag ordering work; typed advanced editors remain incomplete. |
| 5. Dynamic registration form builder | Implemented with nine field types and historical snapshots; locally tested. Bonus registration file field absent. |
| 6. Ticket categories & capacity | Implemented; SQLite final-seat contention passed. PostgreSQL concurrency is unverified. |
| 7. Publishing & public link | Implemented; shared snapshot resolver and local public event smoke passed. |
| 8. Participant registration | Implemented; local submission, recovery and SMTP-capture tests passed. External delivery unverified. QR ticket bonus absent. |
| 9. Event management dashboard | Implemented; participants/search/filter/CSV tested. Bonus registration-over-time charts absent. |
| 10. Admin panel (Bonus) | Not implemented. |
| 11. UI/UX (all screens) | 121 route/viewport observations passed; full WCAG and assistive-technology audit not performed. |

The PDF also lists optional QR tickets, analytics charts, multiple images/video, and form uploads. Those are not implemented and are not represented as completed. The assignment recommends (but does not require) a hosted deployment; none was made.

## Known risks and limits

- Database and concurrency evidence is SQLite-only. A production database architecture must be selected and all tenant, migration, and capacity tests rerun there.
- Cloudinary and external email credentials were not supplied. No live provider upload or email delivery is claimed.
- Trusted proxy headers must be overwritten by the actual ingress and configured only after validating that ingress.
- A CSP, hosted security test, backup/restore exercise, Lighthouse/Core Web Vitals run, production load test, complete WCAG audit, and real-device GPU coverage remain outstanding.
- A test hook route is present in the production route manifest but returned 404 in the production smoke test when its enabling environment variable was absent. Keep that flag unset outside isolated test runs.
- An earlier V3 diagnostic reset `prisma/dev.db`; its prior local rows were unrecoverable. V4 did not touch that file. Reviewer state is separate in `prisma/demo.db` and was backed up before V4 schema sync/seed.
- Backup evidence: `work/db-backups/demo.db.2026-12-09T19-54-04-426Z.11c9fa4d-6332-457b-b28b-62c1d30770a2.sqlite`, SHA-256 `e9cb9a93a6e14620ca7fd302c208c9572b34e66c68bdb8b20332b03f6c03695e`; the script verified the copied database with SQLite `quick_check`. Backups and test fixtures are local ignored artifacts, not part of the repository submission.
- One first seed invocation after installing dependencies synchronized the additive media schema, then stopped because Prisma Client had not yet been generated. The verified backup existed before synchronization; Client generation followed, and seed then completed successfully.

## Reviewer entry point

See [demo script](DEMO_SCRIPT.md), [deployment notes](DEPLOYMENT.md), [assignment compliance matrix](ASSIGNMENT_COMPLIANCE.md), and [test results](TEST_RESULTS.md). Do not present this local audit as hosted production certification or assign a score without applying the hiring rubric yourself.
