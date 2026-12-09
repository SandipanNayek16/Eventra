# EVENTRA production readiness

## Decision

**Local evaluation ready; public production release is conditional.** No unresolved P0/P1 code defect was observed after fixes and regression checks. The remaining P1 release blocker is external email delivery verification/configuration, because confirmation email is a core assignment feature and no provider credentials were available. There is no hosted deployment to certify.

## Readiness by area

| Area | Status | Evidence or action |
|---|---|---|
| Build and static checks | **Ready locally, with tooling warnings** | Clean `npm ci`, lint, strict typecheck, 7 unit tests, 6 E2E tests, Prisma validation/status, and production build pass. `npm audit` reports zero vulnerabilities. npm prints ESLint peer-range overrides for plugins bundled by Next’s config; lint runs successfully on ESLint 10. |
| Existing local database | **Recovered and baselined** | Backed up first, additive schema sync, data-preserving diff, baseline marked applied. One existing org remained; no events or registrations were present. |
| Fresh SQLite database | **Ready for local evaluation** | Tracked baseline migration applied to a disposable blank DB; migration status clean. Existing `db push` databases must be baselined after backup/schema diff. |
| Production database | **Not ready** | Current datasource and checked-in migration target SQLite. Generate/review PostgreSQL-specific migrations and baseline strategy before migration. |
| Authentication and tenant access | **Ready for tested local scope** | Two-org read/write/publish/registration-list/export checks return 404 for foreign ownership; cookie/credential checks pass. Add email verify/reset/session revocation before broad public service. |
| Capacity | **Ready for tested SQLite workload** | Three 20-request concurrent cases preserved quotas. Repeat on PostgreSQL and expected service concurrency after migration. |
| Email | **Blocked on provider configuration/verification** | Resend is wired, but no `RESEND_API_KEY`/`EMAIL_FROM`; delivery, failure retry, suppression/bounce handling, and sender-domain auth were not tested. Registration persists even if send fails. |
| Media storage | **Blocked on provider configuration/verification** | Local upload path tested. Cloudinary credentials absent; production persistent media storage was not tested. |
| Rate limiting | **Not ready for multi-instance public traffic** | Process-local memory and `x-real-ip` input require a trusted proxy and shared store. |
| Accessibility | **Partially verified** | Labels, keyboard builder reorder, reduced-motion path, and layout were checked; full WCAG 2.2 AA, screen reader, focus order, contrast, and real touch-target audit remain. |
| Performance | **Local sample is promising, not certified** | LCP/CLS were measured locally; INP/Lighthouse/field metrics and hosted performance were not measured. |
| Deployment | **Not deployed** | No hosting, production database, CDN, provider secrets, TLS, backups, monitoring, or live health checks configured/verified. |
| Git/submission | **Partially complete** | Public GitHub repository `SandipanNayek16/Eventra` has the app on `main` in one initial import commit. Progressive commit history, demo video, and live link are absent. |

## Release checklist

1. Select managed PostgreSQL, generate provider-specific migration SQL, test upgrade/rollback and data migration on a copy, and verify connection pooling.
2. Configure HTTPS, `AUTH_SECRET`, canonical URL, Cloudinary, Resend, sender-domain authentication, and provider-side abuse controls in a secrets manager.
3. Put rate limits behind a trusted ingress and shared store; do not trust a client-provided address header directly.
4. Define backups/restore, error monitoring, log retention, email send tracking/outbox/retries, upload cleanup, and privacy retention.
5. Run concurrency and cross-tenant tests on the target database and deployment topology.
6. Perform deployed accessibility, performance, security, and browser checks; capture actual Lighthouse/field measurements.
7. Add email verification, password reset, session revocation, and explicit Origin/CSRF checks appropriate for the final auth surface.

## Verified local runtime

The local production build served signup, dashboard, create/publish, public event, registration, confirmation, participant list, and CSV successfully. Production HTTP responses were checked for nosniff, frame-denial, referrer, and permissions headers. This was an isolated local run against the test database and is not a deployment claim.
