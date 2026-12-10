# EVENTRA creative frontend overhaul

- **Reviewed:** 10 December 2026
- **Target:** Local optimized production build
- **Scope:** Marketing experience, shared motion layer, responsive review, and dashboard/editor visual consistency. Existing application workflows and APIs were retained.

## What changed

- Reworked the marketing homepage into an editorial sequence with cinematic event photography, oversized display typography, staggered section compositions, and distinct event imagery.
- Added a custom Three.js ribbon shader with pointer and scroll response, floating ticket shapes, responsive lighting, a capped pixel ratio, and particle movement.
- Added a skippable first-visit brand reveal with an SVG mark morph and staged kinetic type. It tracks hero image, font, and WebGL readiness, starts the hero choreography as the curtain exits, and can be skipped by button or Escape. It does not impose a minimum wait.
- Added masked image and text entrances, parallax, section reveals, magnetic CTAs, and grouped route transitions.
- Added a Three.js image-plane ripple that reuses the already-loaded hero image as its texture, plus pointer-reactive holographic ticket foil on the existing scene loop. The decorative oversized hero initial is click-through so it cannot block canvas input.
- Made the homepage story progress through event page design, live registration activity, and attendee confirmation. Each step changes the visual frame while its copy explains the same stage.
- Added a desktop horizontal event-poster sequence with progress, keyboard-focus-aware controls, and previous/next buttons. It falls back to a vertical image-card grid on mobile, reduced motion, and coarse pointers.
- Kept dashboard and event-builder controls readable and work-oriented, with restrained hover and state motion.
- Added a regression assertion for the story frame lifecycle. The audit found that completed cards could remain active behind the current card; transitions now leave exactly one frame active and visible.

## Motion and fallback behavior

- The hero scene is loaded only near the viewport, pauses when offscreen or when the tab is hidden, and disposes renderer resources on teardown.
- The image ripple, ribbon, floating passes, particles, and ticket foil share the existing render loop and WebGL context; no parallel animation loop or extra hero-image request was added.
- The opening sequence exits when its real readiness checks complete, with short safety ceilings for stalled resources. Skip, Escape, reduced motion, and small/coarse viewports bypass the cinematic path.
- Mobile, coarse-pointer, reduced-motion, constrained-device, and WebGL-failure cases use a static fallback. No artificial loading delay is added.
- Motion is driven by the existing GSAP and Three.js dependencies. No new animation library was added.
- Visible text and controls remain available when motion is reduced or WebGL cannot initialize. The canvas is decorative and hidden from assistive technology.

## Local production performance sample

These are one-run measurements from Playwright Chromium against the local optimized production build. They are directional browser samples, not Lighthouse or field Core Web Vitals. Transfer size includes same-origin resources only; cross-origin image transfer may not be exposed by the browser. No before/after baseline was captured, so this report does not claim a numerical performance improvement.

| Viewport | Response start | DOM content loaded | Load event | LCP sample | CLS sample | Same-origin transfer | WebGL canvas | Horizontal overflow |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Desktop 1440×900 | 9 ms | 30 ms | 408 ms | 228 ms | 0.0041 | 470,614 bytes | 1 | 0 px |
| Mobile 390×844 | 5 ms | 105 ms | 648 ms | 124 ms | 0.0127 | 324,973 bytes | 0 | 0 px |

The mobile sample confirms the WebGL scene is not instantiated at 390px. The measurements are specific to this local browser and machine; they do not establish results on physical devices or hosted infrastructure.

## Visual evidence

The desktop homepage, story, and mobile screenshots were captured from the local optimized production build. Dashboard and builder screenshots, plus the route contact sheet, came from the isolated local E2E visual audit. They use synthetic visual-audit content.

![EVENTRA desktop homepage](creative-frontend/marketing-hero-production.png)

![EVENTRA mobile homepage](creative-frontend/marketing-mobile-production.png)

The opening sequence and pointer-reactive scene evidence:

- [First-visit cinematic opening](creative-frontend/opening-desktop.png)
- [Hero scene after pointer interaction](creative-frontend/image-distortion-hover.png)
- [Horizontal event-poster story](creative-frontend/event-story-production.png)

The scroll-story states are captured separately:

- [Step 1 — event page](creative-frontend/story-step-1.png)
- [Step 2 — registration activity](creative-frontend/story-step-2.png)
- [Step 3 — attendee confirmation](creative-frontend/story-step-3.png)

Operational screens and a route contact sheet:

- [Dashboard](creative-frontend/dashboard-desktop.png)
- [Event builder](creative-frontend/event-builder-desktop.png)
- [Desktop and mobile route contact sheet](creative-frontend/route-contact-sheet.jpg)
- [Raw performance sample](creative-frontend/performance.json)

## Verification

Results after the motion fix:

- `npm run lint` — passed.
- `npm run typecheck` — passed.
- `npm run test` — 17 files, 76 tests passed.
- `npm run build` — passed; optimized production build generated.
- `npm run test:e2e` — 10 tests passed. The suite checks the first-visit opening, pointer input, horizontal story controls, mobile fallback, and 121 route/viewport combinations across 11 viewport widths from 320px to 2560px. No browser errors, failed app responses, unlabeled visible controls, or horizontal overflow were reported.
- `npm run smoke:production` — passed against the local production build with an isolated SQLite database and local SMTP capture. Registration email status was `accepted`, the ticket PDF was 7,123 bytes, analytics returned one registration, and the distinct confirmation, QR verification, printed reference, and download credentials were verified.

## Limits

- No physical-device GPU, assistive-technology, full WCAG, Lighthouse, field Core Web Vitals, or production-load audit was performed.
- Live deployment, hosted database, PostgreSQL concurrency, trusted proxy setup, and external email/media provider delivery remain unverified.
- Photography is served by Unsplash and requires network access.
