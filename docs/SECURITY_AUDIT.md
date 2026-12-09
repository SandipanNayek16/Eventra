# EVENTRA security audit

**Scope:** source review plus local API/browser checks. This is not a penetration test against a hosted service. See [remediation evidence](INDEPENDENT_AUDIT_REMEDIATION.md).

## Authentication and tenant isolation

- Passwords are bcrypt hashed; signed sessions use HttpOnly, SameSite cookies and production Secure settings. Secret strength is checked before account creation.
- Organizer APIs scope event/registration queries to the authenticated organization. E2E creates two organizations and verifies cross-tenant event and participant operations are denied.
- Cookie-authenticated mutation routes enforce browser Origin checks. Forwarded host/proxy assumptions still require validation at the selected deployment ingress.
- No email verification or password reset is implemented.

## Input and registration integrity

- Event, ticket, form and registration values receive server-side validation, including stable IDs, choice options, identity role/type compatibility, payload limits, and date windows.
- Public event reads use an explicit DTO. New registration responses do not expose attendee email, phone or dynamic answers.
- Conditional capacity updates run inside the registration transaction. Idempotency keys bind to canonical request fingerprints and replay committed results before new-registration availability checks.
- Historical answer values and form snapshots are retained; participant lists are paginated and CSV fields are escaped/formula-neutralized.
- E2E exercises two-organization isolation, malformed submissions and concurrent final-seat reservations on SQLite. PostgreSQL concurrency was not run.

## Media, email and privacy

- Upload route requires authentication, bounds multipart reads, decodes JPEG/PNG/WebP content, rejects SVG/animated content, checks dimensions and total pixel count, then re-encodes metadata-stripped WebP. Production Cloudinary storage is coded but not configured or verified.
- Media records are organization-owned. The media proxy permits owners or assets referenced in the active published presentation, validates short-lived Cloudinary URLs, caps bytes, disallows redirects, and sends `no-store`. Local media E2E passed; live provider behavior remains unverified.
- Structured landing-page image references are included in ownership validation and publication media references. A failed media-record insert triggers an owner-scoped Cloudinary destroy attempt; cleanup failures are logged without credentials or provider URLs. Orphaned remote assets still require provider-side inventory/reconciliation because cleanup cannot be guaranteed after a provider/database outage.
- Safe orphan reconciliation is an operator-run, dry-run-first process: inventory only assets under the exact `eventra/<organizationId>` prefix, apply a grace period, compare each `public_id` with `MediaAsset` rows, and require explicit review before deleting unreferenced assets. The repository does not run an automatic remote sweep.
- Confirmation pages set no-index/no-store/referrer protections and expose minimal attendee data. The opaque UUID reference is bearer-like; avoid logging it in future analytics/observability integrations.
- Ticket PDFs use immutable registration presentation and private no-store responses. The QR contains only the opaque public reference; the public verifier returns `{ valid: true|false }` without attendee PII and is rate limited. The reference acts as a bearer capability for confirmation/download; protect it from sharing and logs.
- Email values are escaped; SMTP/Resend operations have a total local deadline and protected retries. SMTP cannot guarantee exactly-once delivery after ambiguous acknowledgement failures. Resend delivery, provider webhooks, bounce handling and production idempotency were not tested.

## Rate limits and database

- Atomic hashed rate-limit buckets and account/email limits are stored in the configured database. Client-supplied forwarding headers are ignored by default; only an explicitly configured trusted single-address header is considered. Verify the ingress overwrites that header before enabling it.
- Production protected actions now fail closed if the configured trusted address is missing; registration applies event-wide limits before per-email limits. Database availability remains required for database-backed limits.
- Current schema and migrations target SQLite. A populated historical fixture passed and all 9 migrations applied to a separate fresh isolated SQLite database; PostgreSQL migration, pooling and deployed isolation checks remain outstanding.
- `npm audit --audit-level=moderate` reported zero vulnerabilities; Prisma validation passed.
- A Content Security Policy and a complete hosted security test have not been completed.

## V4 release notes

Published media authorization follows validated publication snapshots rather than mutable draft event URLs. New media uploads are decoded and normalized before storage; organization ownership is checked when event and profile media are saved. Recovery APIs are rate-limited with trusted production ingress requirements. SMTP transport timeouts and a local-only capture sandbox are available. E2E covers media privacy, key rotation limits, tenant isolation, lost-response recovery, and final-seat capacity contention. See [the detailed V4 audit](V4_FINAL_RELEASE_AUDIT.md) for evidence and disclosure of the earlier development DB reset incident.

## V5 release notes

Media response streaming now enforces the byte cap while reading and cancels oversized streams; remote media created before a failed asset-record insert receives a scoped cleanup attempt. Structured section images join the same ownership and publication rules as event banners. A downloadable QR ticket and real tenant-scoped analytics have dedicated privacy, range, and isolation tests. `NEXT_PUBLIC_APP_URL` must be canonical (HTTPS in production) for ticket QR generation.

## Before production

1. Select and validate the database/hosting architecture; migrate a safe copy and rerun isolation/concurrency tests.
2. Configure trusted ingress, HTTPS, secrets, durable media and Resend in a secret manager.
3. Verify provider sends/retries and operational recovery with real test credentials.
4. Define backups/restore, monitoring, retention, and incident procedures.
5. Add and test CSP; complete hosted security, WCAG and performance review.
