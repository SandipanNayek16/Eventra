# EVENTRA hiring assignment compliance

**Source:** `Event Platform Hiring Assignment.pdf`. This status separates implemented code from locally tested behavior and external production verification.

| Module | Status | Evidence / remaining gap |
|---|---|---|
| 1. Organization registration and authentication | **Implemented; locally tested** | Signup/login/logout, bcrypt password hashing and signed HttpOnly sessions. Cross-organization access checks are included in E2E. No email verification or password reset. |
| 2. Organization dashboard | **Implemented; locally tested** | Dashboard totals, upcoming/past events and recent activity. |
| 3. Event creation | **Implemented; locally tested** | Event details, timezone-aware date editing, capacity, tickets, and local image upload. Cloudinary production uploads are unverified. |
| 4. Landing page builder | **Core implemented; advanced structured content partial** | Distinct templates, three-panel editor, shared preview/public renderer, section order and editing, undo/redo, draft persistence, device preview and typography controls. Heading/body families and weights are configurable from curated self-hosted fonts. Typed schedule/speaker/sponsor/FAQ/venue/contact records and section image collections remain incomplete. |
| 5. Dynamic registration form | **Implemented; locally tested** | Nine required field types, validation, canonical required attendee name/email roles, form snapshots and historical answers. Bonus file-upload registration field is absent. |
| 6. Ticket categories and capacity | **Implemented; SQLite concurrency tested** | Multiple categories, live availability, event/category caps and atomic reservations. Parallel requests against a final seat admit only one successful registration in the local E2E scenario. PostgreSQL behavior is unverified. |
| 7. Publishing and public link | **Implemented; locally tested** | Readable unique slug, publication workflow, private preview and versioned public presentation snapshot. Operational availability remains live. |
| 8. Participant registration | **Implemented; email provider unverified** | Registration, answers, confirmation, replay/idempotency protections, and email lifecycle state. Resend send/delivery has not been verified. QR ticket download is absent. |
| 9. Event management | **Core implemented; bonus analytics partial** | Participant search, filtering, paginated answer details, CSV export, event management and protected retry workflow. Registration-over-time charts are not implemented. |
| 10. Platform admin (bonus) | **Not implemented** | No separate platform administration role or interface. |
| 11. UI/UX | **Locally checked; accessibility audit incomplete** | Ten major routes were observed across 11 assignment viewport sizes (110 observations). Builder keyboard reorder and reduced-motion paths exist. Full WCAG/screen-reader and real-device evaluation remain. |

## Submission readiness

Setup and compliance documentation are present. Local verification results and screenshot evidence are linked in [test results](TEST_RESULTS.md). A demo seed/credential set, demo video, PostgreSQL migration, provider verification and hosted deployment are not supplied. The PDF's deployment recommendation is not treated as completed without a live environment.

## Estimated score

An independent score is intentionally not stated here: this pass did not re-evaluate every point of the PDF rubric against a reviewer environment, and several partial/bonus items remain. The table above provides evidence-based completion status rather than a fabricated score.
