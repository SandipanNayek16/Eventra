# EVENTRA hiring assignment compliance

**Source:** `Event Platform Hiring Assignment.pdf`. Local evidence and unverified deployment claims are separated below. See [V6 final release audit](V6_FINAL_RELEASE_AUDIT.md) and [test results](TEST_RESULTS.md).

| Requirement | Status | Evidence / remaining gap |
|---|---|---|
| Organization registration and authentication | Implemented; locally tested | Signup/login/logout, bcrypt-hashed passwords, signed HttpOnly sessions and two-organization tenant checks. Email verification and password reset are absent. |
| Organization dashboard | Implemented; locally tested | Event and registration metrics, responsive dashboard and analytics entry point. |
| Event creation and management | Implemented; locally tested | Event editing, timezone-aware scheduling, ticket capacity, publish/unpublish/cancel, participants, search/filter and CSV export. |
| Event landing page | Implemented; locally E2E tested | Distinct templates, structured sections, owned media, multiple-image gallery, safe YouTube/Vimeo video section, and same renderer for preview and public event. |
| Dynamic registration form | Implemented; locally E2E tested | Nine supported field types, required/optional settings, identity fields, historical snapshots and advanced text/number/date/checkbox rules enforced on client and server. Private participant file upload is omitted. |
| Ticket categories and capacity | Implemented; SQLite concurrency tested | Event-wide and category capacity are reserved transactionally; concurrent final-seat regression passed. PostgreSQL concurrency was not run. |
| Public publishing and registration | Implemented; locally tested | Published presentation snapshots, public slug, registration validation, closed/cancelled checks, idempotent recovery and confirmation. |
| Participant management and export | Implemented; locally tested | Organization-scoped answer detail, pagination, protected email retry and streamed formula-safe CSV. |
| Registration email | Implemented; local SMTP capture verified | Local sandbox accepted the generated confirmation. External Resend/SMTP delivery is not verified. |
| Reviewer demo data | Implemented; local walkthrough documented | Isolated demo seed and two fictional organizations. Credentials are below. |
| Responsive design and accessibility | Browser checks passed; accessibility partial | Screenshot sweep covers 121 route/viewport observations at 11 widths; no detected horizontal overflow, unlabeled visible controls, app errors or failed app requests. Full WCAG/assistive-technology audit was not performed. |
| Downloadable QR tickets | Implemented; local production smoke and E2E passed | Printed reference, private confirmation, QR verification and PDF download use separate identifiers/credentials. QR validity does not authorize attendee details or ticket download. Unicode glyph fallback preserves original identity in UTF-8 attachment. |
| Registration analytics | Implemented; locally E2E tested | Real event-scoped registrations, date ranges, timezone-aware trends, ticket mix, remaining/capacity and accessible data table. Bounded-query truncation is disclosed. |
| Optional platform administrator | Not implemented | No separate admin authentication, moderation or administrative audit interface. |
| Optional participant file-upload field | Intentionally omitted | A separate private storage/download authorization and abandoned-upload cleanup model was not added without sufficient security verification time. |

## Reviewer credentials

- `reviewer@eventra.demo` / `Eventra-Demo-Only-2026!`
- `second@eventra.demo` / `Eventra-Demo-Only-2026!` (tenant-isolation account)

These are fictional local-only credentials. Run `npm run db:seed`, then set `DATABASE_URL=file:./demo.db`; see [the reviewer walkthrough](DEMO_SCRIPT.md). Do not reuse these credentials in production.

## Submission readiness

Mandatory application workflows have local test evidence, including a fresh local production-build smoke. The captioned 3m27s silent screen recording is available at [`demo/eventra-demo-v6.webm`](demo/eventra-demo-v6.webm); it was created against a new isolated SQLite database and local production build. Its setup creates the account, event, published page and initial registration before capture; it does not visibly demonstrate those steps. A timed narration script is in [DEMO_SCRIPT.md](DEMO_SCRIPT.md), but no audio has been recorded. SQLite local operation was tested; PostgreSQL and hosted production infrastructure were not. Cloudinary, Resend and hosted ingress remain unverified. A live deployment has not been made and the assignment has not been submitted. No official hiring score is claimed. See the current [V7 release verification](V7_FINAL_RELEASE_VERIFICATION.md); prior audit reports are preserved.
