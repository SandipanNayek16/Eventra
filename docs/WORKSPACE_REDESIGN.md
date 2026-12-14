# EVENTRA Command Centre

Updated 14 December 2026. This reference records the workspace redesign, its verification, and remaining limits. Screenshots use synthetic data from a disposable SQLite E2E database. Nine separate recordings are included beside them.

## Before and after

The former dashboard used horizontal navigation, a beige theme, three counters, generic panels, and text-only empty states. It did not provide an organization-wide calendar, an event gallery, or cross-event registration analytics. Its dashboard query selected only eight events before splitting dates, which could hide valid future events. It also counted a published, non-closed event as active even when cancelled or outside its event dates.

The Command Centre uses a persistent authenticated App Router route group, an original lime-and-graphite visual system, responsive navigation, a personalized ticket illustration, live onboarding, four real organization metrics, an actual registration chart, a timezone-aware calendar, and owner-scoped event, attendee, settings, template, and analytics views.

| Before | New workspace |
| --- | --- |
| [Desktop dashboard](creative-frontend/dashboard-desktop.png) | ![Empty organization dashboard](workspace-redesign/screenshots/empty-desktop.png) |
| Existing marketing brand | ![Desktop command centre](workspace-redesign/screenshots/dashboard-desktop.png) |
| Plain mobile form layout | ![Mobile command centre](workspace-redesign/screenshots/dashboard-mobile.png) |

## Visual references

| Reference | Applied product idea |
| --- | --- |
| [Linear](https://linear.app/) | Quiet chrome, dense navigation, keyboard-first movement |
| [Vercel Dashboard](https://vercel.com/dashboard) | Clear project hierarchy and status presentation |
| [Raycast](https://www.raycast.com/) | Search-first command palette interaction |
| [Attio](https://attio.com/) | Editorial workspace density and useful empty states |
| [Framer](https://www.framer.com/) | Direct visual editing and responsive canvas |
| [React Bits](https://reactbits.dev/get-started/index) | Small, purposeful interface motion patterns |
| [Aceternity UI](https://ui.aceternity.com/components) | Reference for restrained accent artwork and surfaces |
| [21st.dev](https://21st.dev/community/components) | Composition and interaction reference |
| [StackBits](https://stackbits.dev/docs/components) | Component reference |
| [Awwwards](https://www.awwwards.com/) | Art direction and typography inspiration |

These are references, not copied paid components. The workspace uses the existing React, Motion, GSAP, CSS, Lucide and SVG stack. TaskForge could not be inspected in this environment, so no claim of direct comparison is made.

## Architecture and component inventory

| Area | Implementation |
| --- | --- |
| Authenticated shell | `src/app/(workspace)/layout.tsx`; one server authentication boundary loads organization identity, applies preferences, and redirects anonymous visits. Existing public, marketing and auth URLs remain outside the group. |
| Navigation | `src/components/workspace/WorkspaceShell.tsx`; persistent sidebar, active indicator, profile menu, responsive native dialog, theme and motion controls, and Ctrl/Cmd+K command palette. |
| Preferences | `src/components/workspace/preferences.ts`; device-scoped theme, collapsed state and animation preference. Reduced-motion OS preference takes priority. |
| Overview | `(workspace)/dashboard/page.tsx`, `RegistrationChart.tsx`, and `src/app/api/dashboard/route.ts`; live KPIs, ticket artwork, data-driven onboarding and a tenant-scoped trend. |
| Events | `EventGallery.tsx`; searchable and filterable card/list views, capacity, status, actions and public links only for published events. |
| Calendar | `EventCalendar.tsx`; month, week and agenda, timezone-aware event details, date selection and pagination. |
| Analytics | `(workspace)/analytics/page.tsx` and `/api/workspace/analytics`; organization totals and registration buckets from real records, bounded row retrieval, custom ranges and an accessible chart table. |
| Attendees | `(workspace)/attendees/page.tsx`, `/api/workspace/attendees`, and event participants page; paginated tenant data, search, contact and answer drawer, confirmation status, CSV and copy feedback. |
| Settings | `(workspace)/organization/settings/page.tsx`; live organizer profile preview, upload progress/drop target, upload cancel, remove confirmation, unsaved state, discard and save notice. Email changes retain the current-password check. |
| Templates | `(workspace)/templates` and `/templates/[template]`; five supported previews use the same renderer as published event pages and link to the real builder. Preview content is explicitly sample content, with registration disabled. |
| Event creation | Existing EventEditor and EventBuilderWorkspace retain their persistence and publishing logic; visible steps navigate to real essentials, design, tickets and review sections. Builder focus mode expands the existing editor in place. |
| Shared styles | `src/styles/workspace.css` scopes visual tokens and responsive behavior under `.ws-shell`. Marketing and public event styling remain separately scoped. |

New GET endpoints validate query values with Zod, derive organization identity from the signed server session, and return bounded, explicit response fields. Event participants now validate route ID and query input before accessing rows. Database queries include the authenticated organization or an event already checked against that organization. Existing transactional registration and its capacity checks were not changed.

The dashboard queries upcoming/happening and completed events independently. Upcoming entries exclude cancelled records; live metrics require a published, non-cancelled event whose event interval includes the current instant. Published count excludes cancelled records. It computes remaining capacity from non-cancelled events. The existing publication snapshot determines public banner media and registration availability.

## Motion inventory

| Component | Motion |
| --- | --- |
| Shell | Shared active link, spring-like width transition, responsive dialog and brief page entrance |
| Welcome banner | Decorative CSS ticket depth, orbit and gentle float; no WebGL startup |
| KPIs | Stable current values and short value interpolation |
| Charts | SVG path reveal, real date-range controls and data table |
| Event cards | Shared layout transition, hover treatment and progress meter |
| Calendar | Month navigation, date selection and native details dialog |
| Command palette | Native modal focus trap, keyboard search, result navigation and Escape |
| Settings | Actual upload progress, abort, and save feedback |
| Builder | Existing undo, redo, responsive views, structure editing and focused layout |

Reduced-motion mode suppresses decorative CSS animation and transitions and configures Motion values accordingly. Native dialog controls preserve Escape behavior and focus containment. All captured recordings show separate individual interactions: [sidebar](workspace-redesign/recordings/01-sidebar.webm), [dashboard entrance](workspace-redesign/recordings/02-dashboard-entrance.webm), [chart](workspace-redesign/recordings/03-chart.webm), [command palette](workspace-redesign/recordings/04-command-palette.webm), [event cards](workspace-redesign/recordings/05-event-cards.webm), [calendar](workspace-redesign/recordings/06-calendar.webm), [settings save](workspace-redesign/recordings/07-settings-save.webm), [theme switch](workspace-redesign/recordings/08-theme-switch.webm), and [builder navigation](workspace-redesign/recordings/09-builder.webm).

## Responsive and accessibility review

The Playwright review exercised 320, 390, 768, 1440, and 2560 CSS-pixel viewport widths. It checked horizontal overflow after each page finished loading, across dashboard, event gallery, calendar, attendees, analytics, settings, templates, appearance, event participant management and event analytics. The run covered desktop and mobile dashboard, settings, analytics, event cards, template previews and theme screenshots.

The first loaded 320px review exposed overflowing dashboard cards and decorative artwork. The panel grid was constrained to minmax columns, card content was allowed to wrap, and decorative artwork stays clipped by its banner. A rerun passed the document-width assertion at the tested widths. Controls use native links, buttons, selects, forms and dialogs with labels and visible focus styling. This is an automated interaction and layout check, not a complete WCAG, screen reader or physical-device audit.

![Light theme overview](workspace-redesign/screenshots/dashboard-light.png)

![Organization settings at mobile width](workspace-redesign/screenshots/organization-settings-mobile.png)

![Event management at mobile width](workspace-redesign/screenshots/events-mobile.png)

## Verification

| Check | Result |
| --- | --- |
| Lint | Passed |
| TypeScript | Passed |
| Vitest | 83 tests passed across 19 files |
| Production build | Passed; workspace pages and APIs were included in the route manifest |
| Workspace E2E | Passed against a unique SQLite database; cross-organization event, attendee and analytics isolation, nine historical events plus a future event, live and cancelled status counts, image upload, settings password requirement, drawer, keyboard search, responsive widths and five renderer previews |
| Separate recordings | Nine interaction-specific WebM captures generated from the isolated E2E workspace |
| Full existing E2E suite | Passed: 21 tests, including builder workflows, creative motion and performance fallbacks, visual route checks at assigned viewport sizes, and workspace data/permissions |
| Isolated production smoke | Passed against a disposable local database and SMTP sink; exercised registration, ticket PDF, QR, capacity and email acceptance in the sandbox |
| Hosted preview | Passed on commit `4c48f81` at [the protected Preview URL](https://eventra-git-codex-workspace-tra-2887d5-sandys-projects-bdc061d3.vercel.app/). The isolated Neon database served all workspace APIs and dashboard; a private image upload/read, event publish, public registration, confirmation page, PDF and QR verification also passed. Preview correctly reports email unavailable because it has no outbound provider. |

### Refinement passes

1. **Layout and art direction:** Created the route-group shell, dark/lime/sage palette, ticket welcome art, KPI hierarchy, event views, calendar and templates.
2. **Interaction quality:** Added command search, keyboard control, filters, event and attendee drawers, real upload progress/cancel, dirty settings, settings feedback, theme preference, calendar selection and focused builder mode. Recordings capture nine interactions independently.
3. **Responsive, performance and usability:** Tested five widths and found/fixed 320px overflow; used a non-WebGL illustration; removed repeated shell session fetches from event creation/attendee management; verified OS and workspace reduced motion; added accessible labels, isolated view boundaries and safe range validation.

## Known limits

- The protected Vercel Preview is wired to its own Neon branch/database and a dedicated session secret. Hosted workspace APIs, private Blob upload/read, event publishing, public registration, confirmation, ticket PDF and QR verification passed. Preview email deliberately has no provider and correctly reports that the confirmation email could not be sent; this preview test does not prove production inbox delivery.
- The local smoke uses an isolated SQLite database and loopback SMTP sink; it does not prove third-party delivery. A fresh synthetic production registration after the workspace deploy was accepted by Gmail SMTP and its exact subject was confirmed in the authorized Gmail inbox on 14 December; the event was unpublished after the check. Preview still has no mail provider. This verifies one same-account delivery, not bulk sending or delivery to unrelated mailboxes. These checks do not prove production load, failover, WCAG conformance, browser coverage beyond the Playwright target, or performance on a range of physical devices.
- Analytics query the matching count accurately but only bucket up to 100,000 selected registration timestamps in application memory. The response discloses truncation; a high-volume deployment should move the grouping to SQL.
- The organization-wide event list and calendar have explicit 100-item pagination. The dashboard shows the nearest six candidates before presenting four.
- Theme and sidebar settings are device-scoped cookies, not synced across user devices.
- Mobile navigation uses an accessible native dialog and CSS transitions. A full motion design system with live notifications was intentionally not added; no fabricated notification count or realtime claim is displayed.
- TaskForge inspection, assistive-technology testing, image contrast review across every template state and browser-specific manual testing remain incomplete.

## Production isolation

The complete browser run uses a newly generated SQLite database and loopback SMTP sink per Playwright setup. Synthetic fixture workspaces, events, attendees and images do not target the user's configured database. A separate Neon preview branch/database was created for the hosted preview plan; production Neon and Vercel credentials were not read into source files or client code.
