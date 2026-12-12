# EVENTRA performance report

> Historical report. See the [current creative performance review](CREATIVE_PERFORMANCE_V3.md) and [production checks](PRODUCTION_VERIFICATION.md) for the December 12–13 revision.

**Environment:** earlier local Next.js production build, `next start`, Playwright Chromium/headless on this machine, 9 December 2026. This sample predates the final remediation changes and was not rerun against the final build. Values are not field-user Core Web Vitals.

## Measured initial homepage load

| Viewport | LCP | CLS | Load event | Same-origin transfer | Images decoded | WebGL canvas | Overflow / JS errors |
|---|---:|---:|---:|---:|---:|---:|---|
| 1440×960 | 844 ms | 0.0000 | 790 ms | 472,858 bytes | 2/2 | 1 | 0 / 0 |
| 390×844 | 72 ms | 0.0000 | 307 ms | 219,947 bytes | 2/2 | 0 | 0 / 0 |

Transfer size is same-origin only; remote Unsplash image bytes are excluded by the browser’s resource timing cross-origin restrictions. LCP may include those images but the displayed byte totals do not. This earlier production smoke recorded no page errors. Desktop WebGL produced a Three.js deprecation warning and headless GPU readback warnings during capture; the latest E2E run no longer logged the Clock warning. Mobile rendered without a WebGL canvas.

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
- Dashboard queries use bounded upcoming/past/recent lists. Participant responses are paginated and CSV export streams batches; large-volume performance has not been benchmarked.

## Remaining measurement work

Rerun measurements on the final production build, then on hosted HTTPS and representative physical devices. Capture Lighthouse/CrUX or equivalent, JS chunk composition, repeated route transitions, interaction event timing, memory after hero mount/unmount/context loss, and query timings with realistic participant volume. The existing numbers are a baseline from an earlier local build, not final-build or production-service guarantees.
