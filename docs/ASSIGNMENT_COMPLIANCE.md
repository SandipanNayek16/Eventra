# EVENTRA hiring assignment compliance

**Source:** `C:\Users\ASUS\Downloads\Event Platform Hiring Assignment.pdf`. Modules 1–9 are core; Module 10 and items labeled Bonus are optional; Module 11 applies to every screen.

| Module | Status | Evidence / remaining gap |
|---|---|---|
| 1. Organization registration and authentication | **Implemented and verified** | Organization signup includes name/email/phone/password/logo/description, login/logout, password hashing, session checks. Duplicate signup 409, wrong password 401, logout invalidates the cookie. Server ownership checks are tested. |
| 2. Organization dashboard | **Implemented and verified** | Event/active/registration metrics, upcoming/past, recent signups, create action. Production build smoke confirmed authenticated dashboard 200 after fixing database schema drift. |
| 3. Event creation | **Implemented and verified** | Name, description, category, schedule, mode/location, organizer/contact, event capacity, banner/logo, ticket setup. End-before-start is rejected. JPEG/PNG/WebP upload flow is locally tested. No explicit event timezone selector. |
| 4. Landing page builder (highest priority) | **Implemented with a font-control gap** | Three distinct templates (bonus), headline/description/highlights, all required content sections, media/theme appearance, preview, public shared renderer, section insert/delete/reorder, drag/keyboard controls, undo/redo/draft recovery. Font-family selection is not available; the customizer changes accent color and page configuration but not font choice. |
| 5. Dynamic registration form builder | **Implemented and verified** | Short/long text, email, phone, number, dropdown, radio, checkbox, date; required flags, custom options, validation, public rendering, historical label/value snapshot. Bonus file-upload registration field is absent. |
| 6. Ticket categories and capacity | **Implemented and verified** | Multiple free categories, category and event limits, dates, closed state, remaining seats, and transactional counter updates. Three 20-request concurrency scenarios passed. Capacity reductions below confirmed counts are rejected. |
| 7. Publishing and public link | **Implemented and verified** | Unique readable slug, public read, publish/unpublish/close/cancel, private preview; unpublished events return 404. |
| 8. Participant registration | **Implemented; email externally unverified** | Dynamic answers, ticket association, unique UUID-style public ID, confirmation, owner participant data. Resend is wired but not configured; no external email delivery claim. QR ticket download (bonus) absent. |
| 9. Event management dashboard | **Implemented and verified** | Per-event totals, ticket sold/remaining, participant details, search/filter/date, CSV, edit/close/publish/unpublish/cancel/delete. Registrations-over-time chart (bonus) absent. Participant API caps at 500 without pagination. |
| 10. Platform admin (bonus) | **Missing** | Not implemented. |
| 11. UI/UX | **Implemented; automated checks pass, full accessibility audit remains** | Responsive experience checked at all 11 assignment viewports across ten routes. 110 checks, zero overflow, HTTP errors, unexpected failed requests, page errors, or visible unlabeled controls. Six expected lazy hero-chunk aborts occurred while the test advanced between routes. Keyboard builder reorder passes. No full WCAG/screen-reader or real-device review. |

## Deliverables and bonus

README, `.env.example`, setup, schema/ER diagram, feature/limitation notes, and local tests are present. GitHub `main` now contains the app in one initial import commit; a meaningful progressive history, hosted deployment, seeded test credential artifact, and 3–5-minute demo video remain absent. The PDF says a live deployment is recommended, not mandatory.

## Estimated rubric score

| Area | Weight | Estimate | Basis |
|---|---:|---:|---|
| Core functionality | 40 | 35 | Core flows work end-to-end; email provider delivery remains unverified. |
| Landing page and form builder | 20 | 17 | Strong sections/templates/custom fields/history/preview; no font selector. |
| Security and data handling | 10 | 8 | Tenant checks, hashing, validation, transactional seats, safe CSV; rate-limit/identity lifecycle gaps remain. |
| Code quality | 10 | 8 | Structure and reusable renderer are sound; SQLite deployment limits and library warning remain. |
| Database design | 10 | 8 | Relational constraints/indexes/snapshots; SQLite and no PostgreSQL migration path yet. |
| UI/UX | 5 | 4 | Responsive, distinctive presentation; full accessibility review incomplete. |
| Documentation and Git | 5 | 2 | Useful setup/docs and a populated GitHub repository, but only one import commit, no hosted link, and no demo video. |
| **Estimated core** | **100** | **82** | Independent estimate, not reviewer score |
| **Bonus** | **+10** | **+6** | Extra templates, drag/drop, event media upload, and tests; admin/QR/chart/form upload absent |
| **Total including estimated bonus** | **110** | **88** | Conservative estimate |

Related evidence: [test results](TEST_RESULTS.md), [security](SECURITY_AUDIT.md), and [production readiness](PRODUCTION_READINESS.md).
