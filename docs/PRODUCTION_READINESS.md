# EVENTRA V6 release readiness

**Decision:** verified for local assignment review, including a captioned 3m27s demo recording; production deployment is not certified and the assignment has not been submitted.

## Verified locally on 2026-12-10

| Check | Result |
|---|---|
| Clean dependency install | `npm ci` passed earlier in the V6 cycle; 510 packages installed, zero vulnerabilities reported at install. |
| Prisma generation / validation | `npm run db:generate` and `npx prisma validate` passed. |
| Lint / typecheck | `npm run lint` and `npm run typecheck` passed. |
| Unit suite | 72 tests passed across 16 files. |
| Production build | Next.js 16.5.1/Turbopack optimized build passed. |
| E2E suite | 9/9 passed in 1.7 minutes with uniquely named SQLite database. Includes builder, gallery/video, advanced validation, tenant isolation, ticket authorization, analytics, final-seat contention and route audit. |
| Migration fixtures | Populated historical fixture passed; all 10 migrations applied to a new isolated SQLite fixture. |
| Dependency audit | `npm audit --audit-level=moderate`: zero moderate-or-higher findings. |
| Local production smoke | Fresh isolated migration + local production server passed signup, event publish, registration, SMTP capture, confirmation, PDF download, QR verification separation, analytics API and responsive checks. |
| Demo recording | `npm run demo:record` produced a captioned, silent 3m27s screen walkthrough on an isolated local production build. |
| Visual review | README screenshots refreshed. Public page, builder, analytics, dashboard, marketing, ticket PDF and confirmation were visually inspected; route sweep checks desktop, tablet and mobile widths. |

Detailed results and exact limits: [test results](TEST_RESULTS.md).

## V6 work verified

- QR verification token, private confirmation credential and ticket download credential are separate. QR returns validity only and cannot authorize private confirmation/PDF. Historical rows get missing credentials lazily without deleting or rewriting registration answers.
- Server PDF rendering preserves tested Bengali, Hindi, accented Latin, and test fixture text; bounded layout protects QR and page edges. Local production URL permits HTTP only on loopback under the explicit smoke-only exception; hosted URLs must be HTTPS.
- Confirmation, email, retry and ticket presentation share the registration snapshot resolver. Malformed snapshots return controlled errors; only missing legacy snapshots use compatibility fallback.
- Cancellation state is visible on confirmation and invalidates QR verification while authorized historical responses remain readable.
- Analytics have an accessible date/count table alongside the visual chart.
- Event gallery supports multiple owned images, reordering, removal, replacement, captions, alt text, masonry/grid/filmstrip, and keyboard/mobile lightbox. Video links accept allowlisted YouTube/Vimeo formats and click-to-load embed.
- Custom form constraints work in builder preview, public form and server API.
- Shared development and reviewer demo databases were left untouched by V6 verification.

## Remaining before a hosted release

- No live deployment, hosted database, PostgreSQL migration/concurrency test, trusted ingress overwrite check, or persistent backup/restore drill was performed.
- Cloudinary and Resend behavior was not tested using real provider credentials. The local production smoke used the SMTP sandbox and no Cloudinary upload.
- Full WCAG/assistive-technology, Lighthouse/Core Web Vitals, physical-device GPU, load and independent penetration tests remain outstanding.
- Platform admin and private participant file upload remain omitted. Email verification/password reset are not included.
- The supplied recording has captions but no voice-over. Add spoken narration if the evaluator expects it. No official hiring score is supplied.

## Database safety

Migration tests and application smoke use unique isolated SQLite paths, not `prisma/dev.db` or `prisma/demo.db`. Historical fixture validation includes populated old-schema rows. V6 did not reset, delete, or sync any shared database. The V3 report's earlier unrecoverable diagnostic reset of `dev.db` remains documented for transparency.

See [V6 audit](V6_FINAL_RELEASE_AUDIT.md), [security review](SECURITY_AUDIT.md), [deployment notes](DEPLOYMENT.md), and [assignment compliance](ASSIGNMENT_COMPLIANCE.md).
