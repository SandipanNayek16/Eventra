# EVENTRA production readiness

**Decision:** Local evaluation ready. A public production release is not certified.

The current evidence, scope table, remaining requirements and exact local test results live in [INDEPENDENT_AUDIT_REMEDIATION.md](INDEPENDENT_AUDIT_REMEDIATION.md). This page is the short status entry point.

## Current status

| Area | Status |
|---|---|
| Lint, typecheck, unit tests, production build | Pass. |
| Playwright E2E | 6 tests passed, including cross-organization access, builder desktop/mobile, registration, concurrency and screenshots. |
| Route screenshots | 110 route/viewport checks, 0 app failures, 0 app page errors. |
| SQLite migrations | 4 additive migrations; local development DB is up to date. |
| Dependency audit | `npm audit --audit-level=moderate`: 0 vulnerabilities. |
| PostgreSQL/Neon | Not provisioned or tested. SQLite schema/migrations are not a PostgreSQL migration plan. |
| Email and image providers | Local code paths exist; production credentials/delivery are not configured or verified. |
| Deployment | No live hosting deployment is claimed. |
| Accessibility and performance | Limited local browser checks only; full WCAG and hosted/field performance audits remain. |

## Release blockers

1. Create a reviewed PostgreSQL migration and data transfer plan; exercise pooling, constraints and concurrent registration on the target database.
2. Configure HTTPS, trusted forwarded-host/IP behavior, email, durable media storage, backups and monitoring in the selected host.
3. Add automatic pending-email recovery and provider lifecycle handling.
4. Finish draft/published content isolation for event fields outside page/form JSON, then run the complete hosted regression suite.
5. Complete WCAG 2.2 AA and target-device performance assessments.
