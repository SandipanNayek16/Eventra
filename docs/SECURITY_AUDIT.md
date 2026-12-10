# EVENTRA V7 security review

**Scope:** source review and local API/browser checks. This is not an external penetration test or hosted-service certification. See [test evidence](TEST_RESULTS.md) and [prior remediation notes](INDEPENDENT_AUDIT_REMEDIATION.md).

## Authentication and tenant isolation

- Passwords are bcrypt hashed. Signed sessions use HttpOnly, SameSite cookies and production Secure settings; the signing secret is server-only and strength-checked.
- Authenticated organizer routes resolve the session, validate request inputs, and scope event, registration, media and analytics access by organization.
- E2E creates two organizations and checks that cross-tenant event and participant operations are denied. Cookie-authenticated mutation routes check browser Origin.
- No email verification or password reset is implemented. Hosted origin/proxy assumptions still need validation at the chosen ingress.

## Input validation and registration integrity

- Zod validates API request bodies and route identifiers before reading or mutating records. Dynamic forms validate supported field schemas, identity-role compatibility, option values, payload limits and configured custom constraints.
- Public registration enforces required fields and custom text length, number range, date range and checkbox selection count constraints on the client and server.
- Conditional event/category capacity updates and registration insertion are within a database transaction. Idempotency keys bind to canonical request fingerprints and replay committed results safely.
- Historical answer values and their submitted form snapshot are retained, independent of later form edits. CSV pages data, quotes values and neutralizes spreadsheet formula prefixes.
- Two-tenant isolation and final-seat contention passed against SQLite. PostgreSQL and multi-instance behavior were not tested.

## Ticket credential separation and privacy

- Each registration has a human-readable `publicId` plus independent high-entropy nullable `confirmationToken`, `verificationToken` and `ticketDownloadToken` values. The additive V7 migration preserves every registration and answer. Historical missing credentials are generated during idempotency recovery or an authorized organizer email retry.
- The QR contains only the verification token. Its rate-limited endpoint returns validity/cancelled state without attendee PII. Possession of that token does not grant confirmation or PDF download access.
- Confirmation uses only its private confirmation token; the PDF route requires the separate download token. Neither the printed `publicId` nor QR verification token authorizes either private resource. Responses use no-store and referrer protections. Avoid logging private credentials.
- The shared registration-presentation resolver uses a valid stored snapshot, documented legacy fallback only when no snapshot exists, and a controlled failure when an existing snapshot is malformed. It does not substitute private draft details.
- Cancellation invalidates ticket verification. Authorized historical registration details remain readable and ticket states reflect cancellation.

## Files and media

- Event image uploads require authentication, bound multipart reads, decode JPEG/PNG/WebP content, reject SVG/animated content, validate dimensions/pixel counts and re-encode metadata-stripped WebP.
- Gallery images reuse the existing organization-owned media pipeline. Draft references are private; public media access follows current validated published references. Public-page gallery images lazy-load. Production Cloudinary operations are coded but not provider-verified.
- Gallery lightbox uses keyboard controls, focus handling and mobile swipe. Video sections validate fixed YouTube/Vimeo host formats and embed IDs; no arbitrary iframe HTML is accepted. Embeds load only after user activation.
- Private participant file uploads are not implemented. Do not use public event-image routes for attendee documents.
- A failed media database insert triggers a scoped Cloudinary cleanup attempt. Remote orphan cleanup cannot be guaranteed through provider/database outages and remains operator reviewed.

## Email, rate limits and database

- Email content is escaped. Confirmation/retry uses the same immutable registration presentation snapshot. SMTP operations have bounded execution, but standard SMTP cannot guarantee exactly-once delivery after ambiguous acknowledgements. External Resend, provider webhooks and bounce handling are not verified.
- Rate limit buckets are hashed and persisted. Client forwarding headers are ignored unless a trusted single-address header is configured; protected production routes fail closed when trusted ingress identity is missing.
- `TRUSTED_PROXY_IP_HEADER` must only be enabled if ingress overwrites the configured header and blocks direct origin access. Hosted behavior has not been checked.
- SQLite migrations include the V6 ticket-token migration and V7 private confirmation-token migration. The final isolated migration fixture applies 11 migrations to fresh SQLite and preserves populated historical registrations. PostgreSQL migration, pooling and deployed isolation checks remain outstanding.
- `npm audit --audit-level=moderate` reported zero vulnerabilities; Prisma schema validation passed.

## Known security limitations

- No hosted deployment, trusted-ingress review, external provider verification, PostgreSQL concurrency test, restore drill, independent penetration test or formal threat model was performed.
- A Content Security Policy and full WCAG/assistive-technology audit remain incomplete.
- Platform administrator and private participant uploads are not implemented. Organization deactivation and administrative moderation are therefore absent.
- Demo credentials are fictional and for local review only; never reuse them in production.

Historical V3–V6 audits remain preserved. See [V7 final release verification](V7_FINAL_RELEASE_VERIFICATION.md) for the current command results and release limitations.
