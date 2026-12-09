# EVENTRA hiring assignment compliance

**Source:** `Event Platform Hiring Assignment.pdf`. Implemented behavior and local verification are distinguished below; see [the V5 final audit](V5_FINAL_RELEASE_AUDIT.md) and [test evidence](TEST_RESULTS.md).

| Module | Status | Evidence / gap |
|---|---|---|
| Organization registration and authentication | Implemented; locally tested | Signup/login/logout, bcrypt and signed HttpOnly sessions; tenant boundaries tested. Email verification and password reset are absent. |
| Organization dashboard | Implemented; locally tested | Dashboard metrics, event groups, activity and responsive checks. |
| Event creation and management | Implemented; locally tested | Event details, timezone-aware scheduling, private bounded image upload, ticket categories, publish/unpublish/cancel, attendee management and CSV export. Authenticated Cloudinary path is not live-provider verified. |
| Landing page builder | Implemented; locally E2E tested | Three-panel builder, differentiated templates, shared preview/public renderer, typography, section order, undo/redo, device preview, and typed schedule, speakers, sponsors, FAQs, highlights, venue and contact editors. Section images use authenticated media and publication references. An event-wide gallery/video is absent. |
| Dynamic registration form | Implemented; locally tested | Nine field types, validation, required canonical name/email roles, versioned public form and retained historical answers. File upload field is absent. |
| Tickets and capacity | Implemented; SQLite concurrency tested | Multiple ticket categories, event/category capacity and concurrent final-seat reservation. PostgreSQL concurrency is unverified. |
| Publishing and public registration | Implemented; locally tested | Readable slug, published presentation snapshot, availability status, idempotency recovery and confirmation. |
| Participants and exports | Implemented; locally tested | Search/filter, paginated answer details, protected email retry and streamed formula-safe CSV. |
| Email notifications | Implemented; local SMTP capture verified | E2E sends through a loopback SMTP capture, verifies confirmation flow and persists the transport message ID. External Resend delivery is unverified. Scheduler requires GitHub `EVENTRA_CRON_URL` and `CRON_SECRET`. |
| Reviewer seed | Implemented; locally verified | `npm run db:seed` creates two fictional organizations, published/draft/upcoming/past events, tickets, forms and sample registration analytics source records in isolated `prisma/demo.db`. |
| UI/UX | Browser sweep passed; accessibility partial | 121 route/viewport observations at 11 viewport widths; no detected overflow, unlabeled visible controls, app errors or failed requests. Full WCAG and assistive-technology audit not performed. |
| Optional QR tickets | Implemented; locally E2E tested | Confirmation preview, downloadable/printable PDF, immutable presentation snapshot, opaque QR reference, and privacy-preserving validity endpoint. |
| Optional analytics dashboard | Implemented; locally E2E tested | Real organization-scoped records, seven/thirty/all/custom ranges, event-timezone daily/weekly trends, ticket mix, capacity, remaining seats, recent activity, loading/empty states and chart description. |
| Optional gallery/video | Not implemented | Multiple event image collection and supported-provider video embeds are absent. |
| Optional platform admin | Not implemented | No separate administrator role or control panel. |

## Reviewer credentials

- `reviewer@eventra.demo` / `Eventra-Demo-Only-2026!`
- `second@eventra.demo` / `Eventra-Demo-Only-2026!` (tenant isolation)

These accounts are fictional and intended only for local review. Run `npm run db:seed`, then launch the app with `DATABASE_URL=file:./demo.db`; see the README for the walkthrough. The seed backs up its explicit demo database before the additive schema sync.

## Submission readiness

The mandatory core workflow and three prioritized bonus features (structured landing sections, QR tickets, and real analytics) are implemented and locally exercised. Historical populated migrations and dedicated isolated E2E databases are covered. No live deployment or demo video is supplied. Production email/media credentials and hosted-ingress verification are unavailable. Gallery/video, platform admin, advanced form constraints and participant file uploads remain incomplete. No official hiring score is claimed.
