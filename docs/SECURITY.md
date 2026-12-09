# Security notes

- Passwords are salted and hashed with bcrypt; plaintext passwords are never persisted or returned.
- Sessions are signed using `AUTH_SECRET` and stored in HttpOnly, SameSite=Lax cookies. HTTPS should be enabled in production.
- Authentication is checked server-side. All event and participant queries include the authenticated organization ID.
- Request bodies use Zod schemas, strings are rendered as escaped React text, and database access uses Prisma parameters.
- Public event reads are restricted to published records. Registration verifies publish/open dates and current quotas inside a transaction.
- CSV values are escaped and spreadsheet formula prefixes are neutralized.
- Registration email content is HTML-escaped before sending. Email delivery is best-effort and does not roll back a confirmed registration.
- Signup, login, public registration, and uploads have rate limits. The current limiter is in-process memory and reads `x-real-ip`; use a shared store behind a trusted proxy in a multi-instance production deployment.
- Uploads validate image signatures and size, reject SVG, and use organization-scoped paths. Development storage is local; production uploads require Cloudinary credentials.
- Set a unique random `AUTH_SECRET`; do not commit `.env` files. Add email verification and password reset before broader public production use.
