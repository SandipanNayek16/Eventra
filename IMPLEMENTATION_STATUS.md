# Implementation status

Updated: 2026-12-09

| Area                                        | Status                 | Evidence / remaining work                                                                                         |
| ------------------------------------------- | ---------------------- | ----------------------------------------------------------------------------------------------------------------- |
| Marketing site and responsive visual system | Implemented            | Responsive R3F hero, GSAP scroll story and image mask, shared motion tokens, mobile/reduced-motion fallbacks; 10 routes reviewed at desktop and 390 px mobile |
| Organization registration, login, logout    | Implemented            | Live API flow passed; bcrypt hashes and signed HttpOnly session                                                   |
| Tenant isolation                            | Implemented            | Cross-organization event read returned 404 in live API flow                                                       |
| Dashboard and event CRUD                    | Implemented            | Dashboard includes upcoming and past event groups, event editor, publish/close/cancel controls and guarded deletion |
| Landing page builder                        | Implemented            | Three-panel editor, three distinct templates, seven section types, live responsive preview, drag and keyboard reordering, undo/redo, scoped session draft recovery; live, private preview and public event use the shared renderer |
| Dynamic form builder                        | Implemented            | Three-panel field palette/canvas/inspector, all nine field types, editable options, required state, validation, drag and keyboard reordering, undo/redo; historical answers retain their submitted labels and values |
| Ticket categories and capacity              | Implemented            | Atomic event/category counters; capacity block verified                                                           |
| Publishing and public page                  | Implemented            | Public read, publishing and registration verified                                                                 |
| Participant registration and confirmation   | Implemented            | Answer persistence, UUID registration ID, confirmation page verified                                              |
| Confirmation email                          | Integrated, unverified | Resend transport wired; provider credentials were absent during the audit, so delivery could not be verified     |
| Participant management and CSV              | Implemented            | Search, ticket/date filters, answers, CSV; search/export verified                                                 |
| Quality checks                              | Passed with warnings   | `npm ci` (zero vulnerabilities), lint, typecheck, production build, 7 Vitest tests, 6 Playwright E2E tests, Prisma validation/status, and `npm audit` (zero vulnerabilities); npm reports ESLint plugin peer-range overrides, documented in `docs/TEST_RESULTS.md` |
| Responsive and accessibility scan          | Passed with limits     | 110 checks across 10 routes and all 11 assignment viewports; no overflow, HTTP errors, unexpected failed requests, browser errors, or unlabeled visible controls. Six lazy hero JavaScript requests were canceled during route changes. This is not a full WCAG audit |
| Database migrations                        | Implemented for SQLite | Baseline applies to a clean SQLite DB; existing local DB is backed up, schema-matched, and baselined. PostgreSQL-specific migrations are not present. |
| Deployment                                  | Not deployed           | No hosted database, image storage, email credentials, or hosting configured                                       |

## Known scope decisions

- SQLite supports local evaluation without external services. `npm run db:prepare` creates its initial file; use PostgreSQL for multi-instance hosting.
- Development uploads are local and ephemeral; production uploads require configured Cloudinary credentials.
- Informational section content is plain text and the available section set is predefined.
- Rate limiting uses per-process memory. Use a shared store for multiple app instances.
- Platform admin, QR tickets, charts, email verification and password reset are not included.
- A live deployment and real provider email send have not been verified.
- GitHub `main` now contains two commits: an initial import and an audit reconciliation. This is a populated repository but still not a meaningful progressive development history.
- The hiring assignment’s downloadable QR tickets, registrations-over-time chart, and platform admin are not implemented. Its bonus file-upload registration field is also absent; event banner/logo uploads are supported.
- The page builder offers three templates and color appearance controls, but not a font-family selector.
- Local production smoke recorded LCP 844 ms desktop / 72 ms mobile and CLS 0.0000 in a short Chromium run; INP, Lighthouse, and field data were not measured.
- Final audit documents: `docs/ERROR_AUDIT_REPORT.md`, `docs/SECURITY_AUDIT.md`, `docs/TEST_RESULTS.md`, `docs/PERFORMANCE_REPORT.md`, `docs/ASSIGNMENT_COMPLIANCE.md`, and `docs/PRODUCTION_READINESS.md`.
