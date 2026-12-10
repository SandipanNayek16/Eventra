# Implementation status

Updated: 2026-12-10

| Area | Status | Evidence / limitation |
|---|---|---|
| Marketing site and motion | Implemented; locally reviewed | Readiness-driven cinematic intro, synchronized hero reveal, Three.js image ripple and pointer-reactive ticket foil, ribbon shader, floating tickets, GSAP horizontal poster story with mobile/reduced-motion fallback, lazy/offscreen WebGL lifecycle, custom cursor, magnetic links, and route transitions. Decorative initials are click-through over the canvas. E2E checks cover pointer response and story controls; the 121 route/viewport audit reported no overflow or browser errors. Local performance samples and screenshots are in [the creative frontend report](docs/CREATIVE_FRONTEND_OVERHAUL.md). Not a physical-device GPU or Core Web Vitals certification. |
| Authentication and organizations | Implemented; local SQLite and Neon PostgreSQL smoke passed | Hashed passwords, signed sessions, tenant-scoped route checks, two-organization E2E. A disposable signup/login/session smoke against Neon passed and cleaned up its temporary organization. Vercel Production now has AUTH_SECRET and database environment variables; final production redeploy/request verification is pending. Email verification and password reset are absent. |
| Event creation and timezone | Implemented; locally tested | Event-local dates, IANA timezones, DST-aware handling, CRUD, cancellation, publication and closed-registration paths. |
| Dashboard and analytics | Implemented; locally tested | Event-scoped filters, event-timezone trend buckets, ticket distribution, capacity, CSV and accessible chart data table. Bounded to 100,000 registrations with truncation disclosure. |
| Landing page builder | Implemented; locally E2E tested | Differentiated templates, three-panel editor, shared preview/public renderer, structured schedule/speaker/sponsor/FAQ/venue/contact sections, gallery/video, media ownership and publication snapshots. |
| Dynamic registration form | Implemented; locally E2E tested | Nine field types, required identity roles, historical answer snapshots, text/number/date/checkbox constraints validated in preview, public form and server API. Private participant file upload is omitted. |
| Tickets, publishing and registration | Implemented; local SQLite verified | Atomic SQLite capacity reservation, idempotency, immutable presentation snapshots, distinct human reference/confirmation/QR/download credentials, neutral cancellation state and glyph-checked Unicode PDF tickets with original-identity attachment fallback. PostgreSQL schema and rate-limit SQL passed smoke checks; final-seat concurrency and full registration behavior on PostgreSQL remain unverified. |
| Email and confirmation | Implemented; local SMTP capture verified | Confirmation and retry use the shared registration presentation resolver. External Resend/SMTP provider delivery is not verified. |
| Event media | Implemented locally; provider path unverified | Gallery uploads reuse the owned media pipeline; local media is private by organization and public only through published references. Production uploads require configured Cloudinary credentials. |
| Security and migrations | Local checks passed | Zod route validation, tenant isolation and rate limits, additive migration, historical populated fixture and isolated fresh migration checks. Hosted ingress remains unverified. |
| Quality checks | Current focused verification passed | Lint, typecheck, production build, 76 unit tests, 11 historical SQLite migration fixtures, and the focused creative-motion E2E passed. Desktop/mobile footer screenshots were reviewed. Neon PostgreSQL migration, pooled connection, rate-limit transaction rollback, and temporary signup/login/session smoke passed. The full E2E suite was not rerun in this pass. |
| Responsive review | Browser checks passed; accessibility partial | Desktop/mobile screenshots and 121 route/viewport observations across 11 widths. A full WCAG/assistive-technology and device-lab audit was not performed. |
| Reviewer demo | Complete browser workflow recorded | [`docs/demo/eventra-final-demo.webm`](docs/demo/eventra-final-demo.webm) is a captioned 3:04.56 silent recording at 1920×1080. It visibly covers signup, event creation and publishing through registration, email sandbox, ticket/QR, participants/CSV and analytics. Narration remains text only. The separate reviewer seed targets only `prisma/demo.db`. |
| Production deployment | Vercel configuration prepared; release redeploy pending | Neon production database and Vercel environment variables are configured. The current public deployment must rebuild from the new pushed commit before its auth fix is live. Cloudinary and Resend remain unconfigured and unverified. |

## Intentionally unimplemented

- Platform administrator module.
- Private participant file-upload fields. This remains intentionally omitted because it needs a separately verified private storage, authorization and cleanup lifecycle.
- Email verification and password reset.

## Submission blockers and limitations

- Live deployment, PostgreSQL migration/concurrency, hosted proxy configuration, external provider verification, backup restore drill, full WCAG, Lighthouse/Core Web Vitals and production load tests remain outstanding.
- The final demo is captioned and silent; the prepared narration has not been recorded.
- No official hiring score is claimed.

See [V7 final release verification](docs/V7_FINAL_RELEASE_VERIFICATION.md), [V6 final release audit](docs/V6_FINAL_RELEASE_AUDIT.md), [assignment compliance](docs/ASSIGNMENT_COMPLIANCE.md), and [test results](docs/TEST_RESULTS.md). The V3 audit disclosed that `prisma/dev.db` was reset during an earlier diagnostic and its former records could not be recovered. V7 verification uses unique isolated test databases and does not modify or delete `prisma/dev.db` or `prisma/demo.db`.
