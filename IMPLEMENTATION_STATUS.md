# Implementation status

Updated: 2026-12-10

| Area | Status | Evidence / limitation |
|---|---|---|
| Marketing site and motion | Implemented | Responsive 3D hero, scroll story, typography and motion fallbacks. Route sweep captured desktop/mobile and intermediate sizes. |
| Authentication and organizations | Implemented; local E2E tested | Hashed passwords, signed sessions, cross-organization access tests. Email verification/password reset are absent. |
| Event creation and timezone | Implemented; locally tested | Event-local datetime parsing/storage and IANA timezone selector; DST cases have unit coverage. |
| Dashboard and event management | Implemented; local E2E tested | Event CRUD, participant filters, paginated responses, CSV, and owner-scoped analytics with event-timezone trends, ticket distribution, capacity and date filters. |
| Landing page builder | Implemented; local E2E tested | Three-panel builder, differentiated templates, shared public/preview renderer, drafts/history, keyboard reorder, curated typography, and typed schedule/speaker/sponsor/FAQ/highlights/venue/contact editors with section controls and item ordering. Single section-item images use existing media ownership and publication checks. |
| Dynamic form builder | Implemented; local E2E tested | Nine field types, required validation, canonical identity roles, persisted snapshots and historical answers. Registration file-upload field is absent. |
| Tickets, publishing and registration | Implemented; SQLite tested | Versioned presentation snapshots, stale-save protection, idempotent registration, atomic capacity reservations, and branded PDF/print tickets with an opaque QR verifier. PostgreSQL concurrency is not verified. |
| Email and confirmation | Implemented; local SMTP capture verified | Resend integration plus bounded lifecycle/recovery; E2E writes generated `.eml` messages to loopback SMTP capture. External Resend delivery is not verified. |
| Media security | Implemented locally; Cloudinary path not provider-verified | Decode/size/dimension checks, metadata-stripped WebP, authenticated Cloudinary assets, owner/public proxy access and local private-file authorization. |
| Security and rate limiting | Local checks passed | Tenant-scoped media and event writes, malformed snapshot rejection, address/event/key recovery limits, IPv4/IPv6 trusted-address normalization. Hosted ingress behavior is not verified. |
| Quality checks | V5 local checks passed | 63 unit tests, 9 E2E tests, lint, typecheck, clean install, optimized production build, Prisma validation, zero moderate-or-higher npm audit findings, and populated plus fresh nine-migration fixtures passed. |
| Responsive review | Passed with limits | V5 route/viewport sweep passed; analytics and ticket screens have added desktop/mobile screenshots. This is not a full accessibility or device-lab audit. |
| Reviewer demo | Implemented; local setup documented | `npm run db:seed` targets only `prisma/demo.db` and backs it up before schema synchronization; V4 seed completed after Prisma Client generation. |
| Production deployment | Not deployed | Production build server smoke passed locally. No hosted database, hosting, Cloudinary or Resend configuration was available. |

## Remaining features

- Multiple image/video gallery.
- Optional platform administrator.
- Advanced custom min/max validation and participant file-upload fields.
- PostgreSQL migration/data transfer, live provider verification and hosting.
- Full WCAG/screen-reader, Lighthouse/Core Web Vitals and production load testing.

See [assignment compliance](docs/ASSIGNMENT_COMPLIANCE.md), [V5 final audit](docs/V5_FINAL_RELEASE_AUDIT.md), and [test results](docs/TEST_RESULTS.md). The V3 audit disclosed that `prisma/dev.db` was reset during an earlier diagnostic and its former records could not be recovered. V5 did not modify or delete `dev.db`; use reviewer `demo.db` or recreate only the development data that is needed.
