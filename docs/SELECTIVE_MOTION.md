# Selective motion refinement

The existing page layouts, typography, palette, scene, navigation coordinator and backend remain in place. The refinements use the existing CSS and animation stack without another graphics context.

## Integrated changes

| Existing component | Reference and implementation | Reason and visible result | Cost and accessibility |
| --- | --- | --- | --- |
| Dashboard KPI cards and event gallery | [Spotlight Card](https://github.com/DavidHDev/react-bits/blob/main/public/r/SpotlightCard-TS-CSS.json), `SurfaceLight.tsx`, `WorkspaceDashboard.tsx`, `EventGallery.tsx` | Pointer-local highlights distinguish interactive surfaces while preserving metrics and posters. | One delegated pointer listener, at most one update per frame while active. Fine pointers only. Disabled for reduced motion and graphics settings. |
| Confirmation ticket | [Spotlight Card](https://github.com/DavidHDev/react-bits/blob/main/public/r/SpotlightCard-TS-CSS.json), `confirmation/[publicId]/page.tsx`, `TicketActions.tsx` | A restrained foil reflection adds depth and download requests have a screen-reader announcement. | No effect on cancelled tickets, QR data or download generation. Highlight is disabled for reduced motion and print. |
| Brand opening and homepage hero | [Shiny Text](https://github.com/DavidHDev/react-bits/blob/main/public/r/ShinyText-TS-CSS.json), `selective-motion.css` | Clipped metallic color gives the existing logo lettering more depth. The hero accent has a subtle light halo. | Static paint, with the original opening timeline and scene retained. Forced-color and print text remain visible. |
| Authentication and primary actions | [Specular Button](https://github.com/DavidHDev/react-bits/blob/main/public/r/SpecularButton-TS-CSS.json), `selective-motion.css` | A short highlight on hover and a masked visual heading entrance refine feedback. | CSS only. No form logic changes. Reduced motion removes the entrance. |
| Sidebar and segmented controls | [Warm Tooltip](https://github.com/DavidHDev/react-bits/blob/main/public/r/WarmTooltip-TS-CSS.json) and [Squish Switch](https://github.com/DavidHDev/react-bits/blob/main/public/r/SquishSwitch-TS-CSS.json), `WorkspaceShell.tsx`, `selective-motion.css` | Collapsed navigation gains focus-visible tooltips. Segmented controls give brief press feedback. | CSS only, native controls and accessible names preserved. Workspace reduced-motion settings suppress transforms. |
| Builder and chart feedback | [Spring Check](https://github.com/DavidHDev/react-bits/blob/main/public/r/SpringCheck-TS-CSS.json) and [Animated List](https://github.com/DavidHDev/react-bits/blob/main/public/r/AnimatedList-TS-CSS.json), `selective-motion.css` | Selected builder items, save status and chart tooltips receive clearer feedback. | Short CSS transitions. Reduced-motion settings suppress motion. |
| Public event sections and gallery | [Scroll Reveal](https://github.com/DavidHDev/react-bits/blob/main/public/r/ScrollReveal-TS-CSS.json) and [Card Swap](https://github.com/DavidHDev/react-bits/blob/main/public/r/CardSwap-TS-CSS.json), `src/components/EventGallery.tsx`, `selective-motion.css` | Template-sensitive section entrances and a lightbox image handoff improve continuity. | Native scroll timelines when supported, visible content otherwise. Reduced motion disables entrances. Previews share the renderer. |
| Dashboard welcome heading | [Scroll Reveal](https://github.com/DavidHDev/react-bits/blob/main/public/r/ScrollReveal-TS-CSS.json), `workspace-v2.css` | A small fade and translation keep the heading legible throughout its entrance. | Existing short animation, with no additional frame loop. Workspace reduced-motion rules still apply. |

The visual direction also draws on [MotionSites](https://motionsites.ai/) and its [background references](https://motionsites.ai/backgrounds). No paid templates or source were copied. React Bits techniques are adapted within EVENTRA under the [upstream license](licenses/react-bits.txt).

## Preserved systems

The existing BrandOpening particle canvas, route coordinator and shared-image transitions, HeroScene shader and adaptive quality, marketing scroll controller, dashboard charts and SVG illustrations remain responsible for their existing animations. The calendar, builder and settings retain their functional controls. The new CSS does not alter authentication, registration, ticket validity or data storage.

## Verification

Local verification on December 15, 2026 used isolated SQLite databases and a loopback SMTP sandbox.

- Lint, typecheck and production build passed.
- Unit tests passed, 85 of 85. Browser tests passed, 24 with one opt-in test skipped.
- Production profiling and registration smoke passed. Cold opening completion was 1.256 s, warm scene readiness 479 ms, and morph p95 16.8 ms. Two of 189 morph intervals exceeded 25 ms.
- Cold JavaScript transfer was 457,593 bytes. The earlier reported figure was 450,716 bytes, about 1.5% lower. The throttled opening completed in 2.398 s.
- Mobile workspace p95 was 33.3 ms in this run. GPU timer queries were unavailable, so frame figures reflect browser timing rather than GPU execution time.
- A single local run is sensitive to machine and browser load. It does not establish performance on physical mobile devices or the hosted deployment.
