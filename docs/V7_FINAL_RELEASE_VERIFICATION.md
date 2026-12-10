# EVENTRA V7 final release verification

**Verification date:** 2026-12-10
**Audited starting commit:** `a7d4fc3974e777531d9b03b69da4c531904e0ef2`
**Scope:** requested final credential privacy, cancellation presentation, Unicode ticket fallback, documentation and regression verification. No feature expansion or database-provider migration was performed.

## Fixes completed

1. **Registration privacy:** human-readable `publicId`, private `confirmationToken`, private `ticketDownloadToken` and public `verificationToken` are distinct. Confirmation pages resolve only by the private confirmation token. Ticket downloads resolve only by the private download token. Public registration responses and idempotency recovery return the private confirmation link credential without exposing the download or QR credential. QR verification returns validity/cancellation only. Historical registrations receive missing values through authorized idempotency recovery or organizer email retry; the additive migration preserves registration records and answers.
2. **Cancelled events:** confirmation is neutral, removes success checkmarks and celebratory motion, and clearly states that the saved registration remains readable while the ticket is invalid for admission. Authorized historical ticket access remains available with a cancelled state.
3. **Unicode ticket fallback:** embedded Noto font character sets and text encoding are checked. Unsupported glyphs are visibly marked and the attendee’s original identity is preserved in a UTF-8 attachment. Coverage depends on the configured fonts/scripts; universal support is not claimed.
4. **Release docs:** reviewed and reconciled README setup, `.env.example`, ER diagram, reviewer seed/credentials, local SMTP sandbox, feature matrix, optional omissions, known limitations, deployment requirements and demo link. V3–V6 historical audit reports remain intact.

## Actual command results

| Command | Observed result |
|---|---|
| `npm run lint` | Passed. |
| `npm run typecheck` | Passed. |
| `npm run test` | Passed: 76 tests in 17 files. |
| `npm run build` | Passed: optimized Next.js 16.5.1/Turbopack build, including the private ticket-download route. |
| `npm run test:e2e` | Passed: 9/9 in 2.6 minutes. Includes builder and mobile interactions, registration recovery and privacy, two-organization isolation, invalid/event-state checks, concurrent final-seat reservation, and responsive route audit. |
| `npm run db:migration-fixtures` | Passed: populated historical fixture retained event, registration and answer data; all 11 migrations applied to a separate fresh SQLite database and migration status was current. |
| `npm run smoke:production` | Passed against local production build, a uniquely named SQLite database and loopback SMTP capture. One registration produced an accepted sandbox email, ticket PDF and analytics count; the script reported reference/confirmation/download/QR separation as true. |
| `npx prisma validate` | Passed. |
| `npm audit --audit-level=moderate` | Passed: zero vulnerabilities. |

E2E, migration and smoke checks used isolated databases. This pass did not reset, delete, overwrite or migrate shared `prisma/dev.db` or `prisma/demo.db`. The SMTP sandbox captured messages locally and sent nothing externally.

## Repository and security review

- Current tracked path scan found no database files, private keys, captured `.eml` messages, or environment files other than the placeholder `.env.example`.
- Tracked-content scan found no matches for common live API-key, GitHub-token, private-key or credential-bearing database URL patterns. The documented reviewer passwords are fictional local-only seed credentials, not service secrets.
- The reviewer seed targets only `prisma/demo.db`, refuses production mode, and makes a SQLite backup before schema sync.
- Organization-scoped authorization, request validation, SQLite transaction/capacity checks and existing safety guards were preserved.

## Reviewer setup

Use Node.js 22.16+ and npm. Follow the [README local setup](../README.md#local-setup), set a private `AUTH_SECRET` in a local `.env`, and use `npm run db:seed` for the separately scoped reviewer database. Then set `DATABASE_URL=file:./demo.db` and run the local server. Fictional reviewer credentials and email sandbox steps are in the README and [reviewer walkthrough](DEMO_SCRIPT.md). Do not use demo credentials in production.

## Demo recording and narration

The repository includes a captioned, silent 3m27s WebM at [`demo/eventra-demo-v6.webm`](demo/eventra-demo-v6.webm), made with fictional data, an isolated SQLite database and a local production build. Inspection of `scripts/record-demo.mjs` shows that organization signup, event creation, publishing and an initial registration are performed by API before screen capture starts. The recording visibly covers the marketing page, authenticated dashboard, builder/device controls, form builder, public registration, confirmation/PDF, analytics and participants/CSV views. It does **not** visually demonstrate the full mandatory flow through signup, event creation and publishing. [DEMO_SCRIPT.md](DEMO_SCRIPT.md) includes prepared, timed narration text aligned to the visible sequence; no voice-over audio was recorded.

**Submission consequence:** implementation verification is complete locally, but the current video is incomplete as evidence of the full mandatory workflow. Record a replacement showing signup, event creation, editing and publishing in the browser before presenting the recording as complete assignment evidence.

## Remaining limitations

- Local SQLite was tested. PostgreSQL schema/migration/concurrency and hosted production infrastructure were not tested; no live deployment was made.
- Cloudinary and Resend were not verified with external credentials. SMTP verification was local sandbox capture only.
- Full WCAG/assistive-technology, physical-device performance, Lighthouse/Core Web Vitals, load, backup-restore and independent penetration tests were not performed.
- Platform administrator and private participant file-upload fields remain intentionally omitted. Email verification and password reset are absent.
- No official hiring score is claimed.

Earlier reports are preserved: [V6 final release audit](V6_FINAL_RELEASE_AUDIT.md), [security review](SECURITY_AUDIT.md), [assignment compliance matrix](ASSIGNMENT_COMPLIANCE.md), and [test results](TEST_RESULTS.md).
