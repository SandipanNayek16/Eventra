# EVENTRA V7 release readiness

**Decision:** application changes passed the final local verification against SQLite. This does not certify a hosted production deployment or complete the assignment submission evidence: the existing silent 3m27s recording does not visibly show signup, event creation, or publishing.

See [V7 final release verification](V7_FINAL_RELEASE_VERIFICATION.md) for exact command results. Earlier V3–V6 audit reports are preserved as historical records.

## Verified locally on 2026-12-10

| Check | Result |
|---|---|
| Lint | `npm run lint` passed. |
| Type check | `npm run typecheck` passed. |
| Unit suite | `npm run test`: 76 tests passed across 17 files. |
| Production build | `npm run build` passed with Next.js 16.5.1/Turbopack. |
| Browser E2E | `npm run test:e2e`: 9/9 passed in 2.6 minutes, including privacy, tenant isolation, concurrency, builder and responsive route audit. |
| Migration fixtures | `npm run db:migration-fixtures` passed against populated historical and fresh isolated SQLite databases; all 11 migrations applied. |
| Prisma schema | `npx prisma validate` passed. |
| Dependency audit | `npm audit --audit-level=moderate`: zero vulnerabilities. |
| Production smoke | `npm run smoke:production` passed on a local production build and isolated SQLite database with local SMTP capture. Confirmation, PDF, QR and reference credentials were distinct. |

All test databases were isolated and uniquely named. The shared development and reviewer demo databases were not reset, deleted, overwritten, or migrated by this pass.

## Release fixes

- Added an additive nullable private confirmation token. Printed registration references and public QR verification credentials cannot retrieve private confirmation details or authorize PDF downloads.
- Kept independent confirmation, QR verification and PDF download tokens; migrated historical rows lazily on idempotency recovery or authorized organizer email retry.
- Replaced celebratory confirmation UI with neutral cancellation messaging while retaining historical details and authorized ticket access.
- Checked font glyph coverage in ticket output and preserved unsupported original identity text in a UTF-8 attachment; support remains dependent on embedded fonts and scripts.
- Reviewed setup, environment example, ER diagram, reviewer instructions, email sandbox, feature/omission matrices, limitations, deployment notes and demo link.

## Submission and deployment limits

- Reviewer seed and fictional local-only credentials are documented in [README](../README.md) and [assignment compliance](ASSIGNMENT_COMPLIANCE.md). Seed data is scoped to `prisma/demo.db` and creates a safety backup before schema sync.
- The 3m27s WebM at `demo/eventra-demo-v6.webm` is silent and captioned. `DEMO_SCRIPT.md` contains prepared narration text, not recorded audio. The capture pre-creates the organization, event, published page and initial registration before video starts; it therefore does **not** visually prove the complete mandatory workflow. Record a replacement that shows those actions before treating the video evidence as complete.
- Local SQLite operation is tested. PostgreSQL migrations/concurrency and hosted production infrastructure are not tested. No live deployment was made.
- Cloudinary and Resend were not verified with external credentials. SMTP was tested only with the local capture sandbox.
- Full WCAG/assistive-technology, physical-device, load, backup-restore and independent penetration testing remain outstanding. Platform administrator and participant file-upload fields remain intentionally omitted.
- No official hiring score is claimed.
