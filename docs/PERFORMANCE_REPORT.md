# EVENTRA performance report

**Environment:** local Next.js production build, `next start`, Playwright Chromium/headless on the supplied machine, 9 December 2026. Values are a small local sample, not field-user Core Web Vitals.

## Measured initial homepage load

| Viewport | LCP | CLS | Load event | Same-origin transfer | Images decoded | WebGL canvas | Overflow / JS errors |
|---|---:|---:|---:|---:|---:|---:|---|
| 1440×960 | 808 ms | 0.0000 | 730 ms | 474,283 bytes | 2/2 | 1 | 0 / 0 |
| 390×844 | 120 ms | 0.0000 | 413 ms | 221,370 bytes | 2/2 | 0 | 0 / 0 |

Transfer size is same-origin only; remote Unsplash image bytes are excluded by the browser’s resource timing cross-origin restrictions. LCP may include those images but the displayed byte totals do not. The production smoke recorded no page errors. Desktop WebGL produced a Three.js deprecation warning and headless GPU readback warnings during capture; mobile rendered without a WebGL canvas.

The app also has a previous local performance sample in `docs/ANIMATIONS.md` (FCP 144 ms desktop, 72 ms mobile, 84 ms reduced-motion, with JS transfer figures). It used a different run and is not mixed into the table above.

## User-requested target comparison

- **LCP ≤ 2.5 s:** the measured local sample is below target on both tested sizes.
- **CLS ≤ 0.1:** the measured initial homepage load was 0.0000 on both sizes. This does not cover every interaction or route.
- **INP ≤ 200 ms:** not measured. No valid field INP can be derived from the short headless navigation run.
- **Lighthouse:** not run. No Lighthouse score is claimed.

## Implementation and performance controls reviewed

- R3F is lazy-loaded near the desktop hero, skipped on mobile/reduced-motion, capped at DPR 1.25 and 30fps, and paused offscreen through IntersectionObserver. WebGL failure/context loss fall back to CSS artwork. No canvas was created in the mobile production smoke.
- Marketing images use responsive sources; non-hero story images are lazy loaded. Production smoke decoded both hero images.
- Marketing ScrollTrigger work is context-scoped and reverted; Motion effects honor reduced motion. The scene’s invalidation timer/animation frame is stopped when inactive/unmounted.
- Dashboard metrics and confirmation are small Motion effects; no ongoing dashboard render loop was found.
- Dashboard queries use bounded upcoming/past/recent lists. Participant UI fetch is limited to 500 records; CSV export is currently unpaginated and loads all participant rows/answers, which may require streaming or batching at larger events.

## Remaining measurement work

Measure on a hosted HTTPS deployment and representative physical devices. Capture Lighthouse/CrUX or equivalent, JS chunk composition, repeated route transitions, interaction event timing, memory after hero mount/unmount/context loss, and query timings with a realistic participant volume. The present numbers are raw local Chromium observations, not a production service-level guarantee.
