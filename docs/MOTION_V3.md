# Selective motion V3

The existing layouts, sculpture geometry, data flows, and preferences remain in place. The effects below are original, lightweight adaptations of the referenced techniques. No additional animation engine or WebGL context is required.

| Reference | EVENTRA implementation | Behavior and cost |
| --- | --- | --- |
| [Particle Text](https://reactbits.dev/c/text-animations/particle-text), [Stroke Text](https://reactbits.dev/c/text-animations/stroke-text), [Metallic Paint](https://reactbits.dev/c/text-animations/metallic-paint) | `BrandOpening.tsx`, `selective-motion-v3.css` | Sampled wordmark particles assemble behind the semantic visual wordmark, with an SVG stroke and existing metallic lettering. Mobile limits particles to 110, desktop to 300. No WebGL startup. Reduced motion skips the opening. |
| [Fold Text](https://reactbits.dev/c/text-animations/fold-text), [Echo Text](https://reactbits.dev/c/text-animations/echo-text) | `page.tsx`, `selective-motion-v3.css` | A scroll-linked fold on a story heading and a short footer wordmark echo. Static text remains readable without animation support. |
| [Pixel Swap](https://reactbits.dev/c/animations/pixel-swap), [Pixel Transition](https://reactbits.dev/c/animations/pixel-transition) | `CreativeRouteTransition.tsx`, `route-motion.css`, `selective-motion-v3.css` | Geometric masks on existing route tiles and panels. Shared images and navigation recovery remain intact. Reduced motion bypasses the curtain. |
| [MotionSites backgrounds](https://motionsites.ai/backgrounds), [Holo Card](https://reactbits.dev/c/components/holo-card) | `WorkspaceDashboard.tsx`, `selective-motion-v3.css` | Original SVG fibers behind existing ticket art, a short entrance and pointer lighting. Static artwork on mobile and reduced motion, with no added graphics context. |
| [Activity Ribbon](https://reactbits.dev/c/micro/activity-ribbon) | `RegistrationChart.tsx` | Registration counts determine ribbon opacity. Existing crosshair, range input, tooltips and table remain available. SVG only. |
| [Spring Check](https://reactbits.dev/c/micro/spring-check), [Rubber Segment](https://reactbits.dev/c/micro/rubber-segment), [Status Mark](https://reactbits.dev/c/micro/status-mark) | `EventRegistrationFields.tsx`, `EventCalendar.tsx`, `LoadingSurface.tsx`, `StatusMark.tsx`, `EventBuilderWorkspace.tsx` | Native controls retain focus and keyboard behavior. Brief selection feedback and a lattice for real pending states. Motion is optional. |
| [Scrub Field](https://reactbits.dev/c/micro/scrub-field) | `ScrubNumber.tsx`, `EventBuilderWorkspace.tsx` | Optional mouse drag adjusts existing numeric rules within bounds and commits once on release. Typed input remains available, including on touch devices. |
| [Halftone Reveal](https://reactbits.dev/c/animations/halftone-reveal), [Glare Hover](https://reactbits.dev/c/animations/glare-hover), [Flip Card](https://reactbits.dev/c/components/flip-card) | `EventGallery.tsx`, `TemplateWorkspace.tsx`, `selective-motion-v3.css` | Brief dotted photo overlay and subtle template perspective. Images remain sharp at rest and selection stays immediate. Hover effects require a fine pointer. |
| [MotionSites 3D](https://motionsites.ai/3d-websites), [Holo Mosaic](https://reactbits.dev/backgrounds/holo-mosaic) | `foil-shaders.ts`, `selective-motion-v3.css` | A studio reflection follows the existing sculpture timeline in either direction. Ticket foil uses a CSS sweep behind stable QR content. No geometry or ticket credentials change. |

The React Bits catalog and the upstream TypeScript sources for Depth Text, Fold Text, Echo Text, Activity Ribbon, Rubber Segment, Holo Card and Spring Check were inspected. The full shader-based backgrounds and custom select were considered and left out to preserve the current graphics budget and native form behavior. MotionSites premium templates were not accessed.

## Evidence

See [before and after captures](motion-v3-evidence). The before images and recording were captured for the immediately preceding refinement; the after capture uses an isolated local test workspace with synthetic data. The datasets and browser timings differ, so these are visual references rather than a controlled pixel comparison.

Run `EVENTRA_CAPTURE_V3=1 npm run test:e2e -- e2e/motion-v3-evidence.spec.ts` in a shell with the environment variable set to capture again. The Playwright setup creates an isolated SQLite database.

## Verification

Local production profiling after simplifying the reflection shader recorded a 1,316 ms loader exit, 1,749 ms cold scene readiness, 493 ms warm scene readiness and 16.8 ms morph p95. Five of 189 morph intervals exceeded 25 ms (2.65%). The preceding report recorded 16.8 ms and 0.53% respectively. These single-run browser measurements vary with device and load. Physical GPU timing was unavailable in the local browser.

The isolated production smoke passed registration, ticket and QR checks with a sandbox SMTP acceptance. This pass did not send live email or verify a deployed Vercel revision.

Lint, TypeScript, 85 unit tests, the production build and 30 browser tests passed. Three opt-in browser tests were skipped in the full run. The V3 evidence capture passed separately.

## Workflow follow-up

The dashboard refreshes its authenticated snapshot when the window regains focus. Only newly mounted sign-ups enter with motion, and a response for a different organization is ignored. Background failures retain the last successful snapshot. No polling or simulated registrations are used.

Public FAQ disclosures now animate their height where supported and retain native keyboard behavior. Organization settings show a drop target while a file is dragged over the logo area. Both use static alternatives when motion is unavailable.

The [expanded captures](motion-v3-evidence/after) include signup, event management, builder, event analytics, participants, organization settings, appearance, public event and confirmation. They use isolated local fixtures. The opt-in capture also records navigation through these pages. Live email delivery and physical-device performance remain outside this local verification.

The follow-up passed lint, type checking, 85 unit tests, the production build, isolated production smoke and 31 browser tests. Three opt-in tests were skipped in the full suite, and the expanded capture passed separately. The latest local profile measured a 1,337 ms loader exit, 1,803 ms cold scene readiness, 487 ms warm readiness, 33.3 ms morph p95 (11 of 190 intervals above 25 ms), and 33.3 ms mobile workspace p95. The morph result exceeded the previous 16.8 ms measurement. This follow-up did not change the hero renderer or shader, and the browser trace does not establish the cause of the difference.
