# EVENTRA security audit

**Scope:** source review plus local API/browser tests. This is not a penetration test against a hosted service. See [the current remediation report](INDEPENDENT_AUDIT_REMEDIATION.md) for final checks and outstanding items.

## Authentication and session

- Passwords use bcrypt work factor 12; signup/login enforce the 72 UTF-8 byte bcrypt limit.
- Signed HS256 JWTs are stored in an HttpOnly, SameSite=Lax cookie with a seven-day lifetime; production sets Secure.
- `AUTH_SECRET` is checked before account creation and must have at least 32 characters. Secret values were not printed or stored in audit artifacts.
- Logout increments an organization session version. Tokens carrying an older version are rejected on subsequent requests.
- Two-organization tests covered login/logout, duplicate/wrong credentials, protected APIs, foreign event reads/updates/deletes/publishes/participant lists/exports, and dashboard separation.
- Email verification and password reset are not implemented. Session revocation invalidates all active sessions for the organization; per-device sessions are not supported.

## Tenant isolation and input validation

- Organizer reads and writes resolve the signed session and scope database queries by `organizationId`.
- Event and form inputs use Zod validation. Unknown answer IDs, malformed choice fields, invalid email/phone/number/date values, and invalid ticket IDs are rejected.
- Attendee identity fields have explicit type and uniqueness validation; required attendee name is enforced.
- Cookie-authenticated mutation routes reject browser Origins that do not match the forwarded browser-facing host and protocol. An E2E forged-Origin request returned 403.
- Public event responses use an explicit DTO; organization IDs, form versions, private configuration snapshots, registration records and ticket internals are not exposed.

## Registration integrity and output

- Event/ticket capacity is reserved through conditional updates against live database capacities inside the registration transaction. Publish state, close state, event dates and form version are rechecked.
- Registration idempotency keys are hashed and bound to a request hash. Retries return the original registration and do not increment seat counters twice.
- Numeric and checkbox answers are stored in typed JSON while legacy string values and form snapshots remain for historical readability.
- Participant CSV streams batches, uses field IDs in dynamic headers, escapes CSV values and neutralizes spreadsheet formula prefixes.
- Two-organization and concurrency tests pass on SQLite. No PostgreSQL concurrency test was performed.

## Media and email

- Uploads require a session, cap files at 5 MiB, accept JPEG/PNG/WebP signatures and reject SVG. Local URLs can only be attached by their owning organization and use `private, no-store` cache headers.
- Production Cloudinary storage was not configured or tested. Image signatures are checked, but images are not decoded and re-encoded; add that hardening if uploads become broadly public.
- Email HTML values are escaped. Send status, attempt count and timestamp are persisted; a protected retry endpoint claims failed sends atomically. No live provider send, provider retry, bounce handling or sender-domain verification was tested. A process crash after registration but before the synchronous send can leave status pending; there is no automatic outbox worker.

## Rate limits, database and headers

- Signup, login, registration and uploads use atomic hashed rate-limit buckets in the configured database, shared by instances using the same database. Expired rows are cleaned periodically.
- Client IP uses `x-real-ip`; the selected host must overwrite forwarding headers at a trusted ingress. This has not been verified on a hosted deployment.
- `npm audit --audit-level=moderate` reported zero vulnerabilities. `npx prisma validate` passed and local migration status is up to date.
- The schema and checked-in migrations target SQLite. PostgreSQL/Neon migration SQL, connection pooling and hosted tenant/capacity checks remain outstanding.
- Existing production-build responses were previously checked for `nosniff`, frame denial, referrer and permissions headers. A Content Security Policy is not configured.
- Three.js and its types are pinned at 0.182.0 to avoid React Three Fiber 9's internal deprecated Clock warning; the installed Fiber peer range accepts that version. Re-evaluate this pin when Fiber migrates to `THREE.Timer`.

## Before public production

1. Generate and review PostgreSQL migrations, migrate a safe data copy, and rerun cross-tenant and concurrent-capacity tests on the target database.
2. Configure HTTPS, trusted proxy headers, `AUTH_SECRET`, Cloudinary and Resend in the host's secret manager.
3. Add an outbox/worker for automatic pending/failed email recovery and persist the provider's message identifier.
4. Decide retention, backups/restore, monitoring, logging and durable media cleanup policies.
5. Add a tested CSP and complete hosted security, accessibility and performance audits.
