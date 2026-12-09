# EVENTRA security audit

**Scope:** source review plus local API/browser tests. This is not a penetration test against a hosted service.

## Findings

### Authentication and session

- Passwords are bcrypt-hashed (work factor 12); API responses select public organization fields and do not return `passwordHash`.
- Sessions use signed HS256 JWTs in an HttpOnly, SameSite=Lax cookie with a seven-day lifetime; production sets Secure.
- `AUTH_SECRET` is required and checked for at least 32 characters. Secret values were not printed or stored in audit artifacts.
- Signup, login, logout, wrong-password, duplicate-email, session persistence, and unauthenticated owner APIs were exercised. Signup was 201; wrong password 401; duplicate email 409; logout invalidated the browser cookie; subsequent session lookup returned 401.
- There is no server-side token revocation list. A stolen signed token remains valid until expiry unless the signing secret is rotated. Email verification and password reset are absent.

### Tenant isolation and IDOR

Two organizations were independently registered. The second organization attempted to read, patch, delete, publish, list registrations, and export the first organization’s event. Each owned-resource operation returned 404. Its dashboard did not expose the first event’s slug. An unowned, unpublished local media URL returned 404 to the other organization. Public media is served only after an image is referenced by a published event or organization logo. No cross-organization participant or event disclosure was observed in these tests.

Coverage was against the endpoints present in this repository; there are no separate API routes for analytics, organization settings, or ticket CRUD. Ticket edits are mediated by the owner-scoped event PATCH route.

### Validation, injection, and output

- Route-handler input uses Zod. Prisma parameterization is used; React renders user copy as text. No `dangerouslySetInnerHTML` or raw SQL was found in the reviewed project routes.
- Dynamic registration validates required values, email, phone, number, actual date, and allowed choice values. Unknown top-level payload keys and unknown answer field IDs are rejected.
- Public registration errors no longer return unexpected raw persistence exception messages. Signup duplicate-email conflicts return a generic 409.
- CSV cells quote quotes/commas/newlines and neutralize formula prefixes. Unit tests cover formula strings and quotes; CSV was also exercised in E2E and production smoke.
- Email HTML values are escaped. External delivery was not exercised.

### Capacity and transaction controls

Event and ticket counters use conditional database updates within a transaction; registration rows/answers commit with the seat reservation. The transaction rechecks publish, close, cancel, event time window, and quotas. Twenty requests competed for the last seat in each of three cases (category limit, event-wide limit, and two categories); observed results were one success/19 rejects for each one-seat case and 20 accepted for the two categories with capacity 10 each. No overbooking or counter mismatch was observed.

### Uploads

The upload endpoint requires an authenticated session, caps files at 5 MiB, accepts JPEG/PNG/WebP signatures, rejects SVG, writes unpredictable UUID filenames under organization-scoped paths, and returns `nosniff`. Tests verified owner read, other-tenant 404 for an unpublished asset, and SVG rejection (415). Cloudinary-backed production storage was not configured or tested. The implementation checks leading file signatures rather than fully decoding/re-encoding every image; use a hardened image decoder and malware/content scanning if uploads become high-risk or broadly public.

### Rate limiting and cross-site requests

- Signup, login, public registration, and uploads use per-process in-memory limits. The address comes from `x-real-ip`; this is safe only behind a trusted proxy that overwrites the header. Direct exposure or untrusted forwarding allows spoofing/bypass, and multiple instances do not share limits. Replace with a shared store and trusted ingress configuration before public multi-instance deployment.
- Cookies are SameSite=Lax and JSON APIs do not enable permissive CORS. No explicit CSRF token or Origin validation is implemented. A formal cross-site request test was not performed; add origin checks/CSRF tokens if cookie-authenticated mutation routes expand or accept simple cross-origin requests.

### Headers and dependency audit

Production responses were verified to include `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, and a restrictive `Permissions-Policy`. A CSP is not configured; introducing one requires allowing the app’s Next inline scripts, external photography, and WebGL resources safely.

`npm audit --audit-level=moderate` reported zero vulnerabilities. `npm outdated` reports newer versions outside the pinned/current ranges, including major Prisma releases; no blind major upgrade was applied. `npm ls --depth=0` also lists `@emnapi/runtime`, `@img/sharp-wasm32`, and `tslib` as extraneous install-tree packages after `npm ci`. Their presence did not affect lint, typecheck, tests, or build; their origin remains unexplained. These are not reported as known vulnerable packages.

`npm ci` completes, but npm emits peer-range override warnings because ESLint 10 is accepted by `eslint-config-next` while three bundled plugins still declare peer support only through ESLint 9. `npm run lint` passes with ESLint 10. The newest ESLint 9 release line is marked unsupported, so downgrading to it was not selected as the fix.

## Residual security actions before public production

1. Configure and verify email/storage providers, TLS, and trusted reverse-proxy behavior.
2. Move to PostgreSQL with reviewed provider-specific migrations and a shared rate limiter.
3. Add email verification, password reset, session revocation, and explicit CSRF/origin protection as the account surface grows.
4. Add CSP with a tested nonce/hash approach; do not apply a restrictive static policy that breaks Next rendering or the hero.
5. Decode/re-encode uploaded images and add quotas/retention controls for durable public storage.
6. Perform a full security assessment against the hosted configuration and actual infrastructure.
