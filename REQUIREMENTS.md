# Requirements traceability

Source: *Event Platform Hiring Assignment.pdf* (six pages). The user-supplied pasted brief supplies implementation preferences; the PDF remains authoritative for functional scope. Core modules 1–9 receive priority; module 10 is bonus.

| PDF requirement | Planned implementation | Status |
| --- | --- | --- |
| Org sign-up/login/logout and server-enforced isolation | Hashed credentials, signed HttpOnly session cookie, owner-scoped queries | Implemented; cross-tenant API tests passed locally |
| Dashboard totals, upcoming/past, recent registrations, quick create | Owner-scoped dashboard | Implemented; upcoming/past, totals, recent and quick create |
| Event details and banner/logo | Event editor and safe image upload | Implemented; organizer contacts and validated JPEG/PNG/WebP upload |
| No-code landing page with required sections, reorder, theme, preview | Structured page configuration and private preview | Implemented; editable section copy, ordering, theme, preview |
| Dynamic fields, nine field types, options and validation | Event form configuration and stored answer snapshots | Implemented; required, email/phone and choice validation |
| Free categories, per-category and event capacity, dates | Ticket categories and transactional registration endpoint | Implemented; capacity enforcement smoke check passed |
| Publish, unpublish, close, readable public URL | Unique event slug and public route | Implemented; public route available only after publish |
| Registration ID, stored answers, confirmation and email | Registration records and confirmation view; Resend transport | Implemented except live email delivery, which needs credentials |
| Stats, participant detail/search/filter/CSV and event actions | Event operations screen and export route | Implemented; attendee details, search, ticket/date filter, CSV and lifecycle actions |
| Admin panel, QR tickets, drag and drop, advanced analytics | Optional assignment bonuses | Deferred |
| Responsive UI, validation, errors/loading/empty states | Design system and form/server handling | Implemented; desktop/mobile review and core flow checks passed |

Optional rows remain deferred. Provider email and production media storage require credentials. Local/CI regression coverage is in Vitest and Playwright; live provider delivery remains unverified.
