# EVENTRA Command Centre V2

## Changes

The existing authenticated workspace remains in place. The overview now includes recent completed events, a registration activity timeline, capacity utilization, distinct KPI treatments, and real 14-day creation and registration trends. The welcome artwork and category posters are original SVGs. The workspace does not create a WebGL context.

## Data and interaction corrections

- Published and cancelled schedules use their last published presentation when available. Draft-only events use draft dates. Completed history excludes unfinished drafts.
- The calendar synchronizes the selected date during month, week and keyboard navigation. Multi-day labels use each event's timezone. Counts are explicitly limited to the loaded page when additional pages exist.
- Event search uses the published title when applicable. Attendee search includes phone numbers and uses case-insensitive matching. SQLite's built-in case folding is primarily ASCII.
- The command palette requests suggestions only while open, debounces input and aborts superseded requests.
- Registration trends are aggregated in the database, with UTC day, week and month buckets. The response is bounded to 1,200 periods. Queries always scope data to the current organization.
- Initial overview data is loaded on the server. The chart is streamed through Suspense. Private data is not cached across requests or organizations.
- Onboarding dismissal uses the immutable organization ID.

## Design and motion

The workspace retains its dark, light and system themes. Changes include a layered ticket illustration, pointer parallax, short masked heading entrance, distinct KPI icons and sparklines, a responsive chart with aligned axes and keyboard-operated data exploration, capacity rings, event posters, calendar labels and animated SVG empty states. Anime.js is loaded on demand for empty-state paths. Existing Motion controls handle layout transitions and respect reduced motion. Builder save and publish controls reuse the existing event workflow.

## Evidence

- Before screenshots are in [the V1 screenshot directory](workspace-redesign/screenshots/).
- [V2 screenshots](workspace-redesign-v2/screenshots/) cover the overview, empty state, mobile, events, calendar, analytics and settings.
- [Workspace interaction recording](workspace-redesign-v2/workspace-interactions.webm) shows the actual local browser experience with synthetic data.
- Capture with `EVENTRA_CAPTURE_WORKSPACE_V2=1 npm run test:e2e -- e2e/workspace-v2-evidence.spec.ts` in a shell that supports that environment assignment. On PowerShell set `$env:EVENTRA_CAPTURE_WORKSPACE_V2='1'` first. Evidence capture uses a fresh isolated SQLite database and the local SMTP sandbox.

## Email operations

Production retains its Gmail SMTP configuration. The sender must match an authorized Gmail identity. Store `SMTP_URL` and `EMAIL_FROM` as server-only environment settings. Do not log credentials or include them in screenshots.

Google documents a standard Gmail limit of approximately 500 outgoing messages per day, with additional account and abuse controls. Limits can change. See [Google's sending limits](https://support.google.com/mail/answer/22839) and [account limits](https://support.google.com/mail/answer/12921167).

Registration email is claimed with a 90-second lease. Failed attempts are eligible for recovery after exponential delays, up to five attempts. The scheduled GitHub recovery workflow processes at most three messages per run when its URL and secret are configured. Monitor failed and expired sending states, recovery workflow failures, SMTP rejection and mailbox bounces. SMTP acceptance does not establish inbox delivery. A crash after provider acceptance and before the database update can cause a duplicate on retry. Confirm delivery with an authorized inbox and use a transactional provider with a verified domain and delivery webhooks when volume warrants it.

## Verification and limitations

### Defect results

| Finding | Resolution |
|---|---|
| WS-01 | Restored recently completed events and linked to filtered history. |
| WS-02 | Month and week navigation update the selected date. |
| WS-03 | Published views use the published schedule and title. Draft edits remain separate. |
| WS-04 | Search runs only while the command palette is open and cancels stale requests. |
| WS-05 | Database queries aggregate registration buckets without loading individual timestamps. |
| WS-06 | Event and attendee searches use case-insensitive matching on both providers. |
| WS-07 | Calendar counts identify when the loaded page is incomplete. |
| WS-08 | Onboarding dismissal uses the organization ID. |
| WS-09 | The server renders initial metrics and streams the chart independently. |
| WS-10 | The chart aligns labels and axes in one SVG and supports keyboard exploration. |

### Verification results

On 15 December 2026, lint, type checking, 85 unit tests, the production build, and the production smoke test passed. The full Playwright run passed 22 tests with one opt-in evidence test skipped. The evidence test was also run separately with capture enabled. The browser suite preceded the final low-tier graphics adjustment, which was checked by the production benchmark and build.

An isolated Vercel preview with a separate Neon PostgreSQL database passed signup, publishing, published-schedule search after a draft edit, public registration, analytics, dashboard and calendar checks. A missing trusted-proxy setting initially blocked signup and was configured for the preview. No production email was sent for this verification.

The local Chromium production benchmark measured a 1,301 ms cold opening exit, 1,751 ms cold scene readiness, and 504 ms warm scene readiness. Morph p95 was 16.8 ms with 1 of 189 intervals above 25 ms, compared with 33.3 ms and 15 of 189 before reducing low-tier rendering work in this session. Cold JavaScript transfer was 457,154 bytes. The throttled opening exited at 2,724 ms with a 66.6 ms frame p95.

Workspace dashboard, palette, chart, calendar and builder samples each recorded a 16.8 ms p95 and no long tasks in this run. The emulated mobile workspace sample recorded 33.3 ms p95. These are single-machine measurements with tracing enabled. GPU timer queries were unavailable, and the results do not establish performance on all devices.

The automated suite covers workspace navigation, tenant boundaries, registration, publishing, responsive widths, reduced motion, and the published schedule regression. Additional isolated aggregation and calendar tests are provided in `e2e/workspace-v2.spec.ts` and `src/lib/calendar-dates.test.ts`.

Physical-device screen-reader testing and production load testing remain outstanding. Browser emulation does not replace a physical accessibility audit. No new external email delivery is inferred from local SMTP tests.
