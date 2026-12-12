# EVENTRA motion design system

Reviewed 12 December 2026. This describes the present implementation and its limits. It does not claim every motion request in the creative brief is complete.

## Engine responsibilities

| Engine | Use |
| --- | --- |
| CSS and Web Animations API | Decorative route masks, hover/focus feedback and small standalone transitions. Native browser navigation remains authoritative. |
| GSAP + ScrollTrigger | Homepage intro, chapter choreography, poster story, scroll reveals and footer sequence. ScrollTrigger is refreshed and reverted with the marketing root lifecycle. |
| Motion | React auth entrances and errors, loaded metrics, builder feedback and motion-lab studies. |
| Anime.js | Selected SVG path drawing in the opening and replayable vector study. It is loaded only when that animation starts. |
| Lenis | Fine-pointer desktop marketing scroll only. Native scrolling is retained elsewhere and remains available when Lenis fails. |
| Three.js / React Three Fiber / GLSL | Existing lazy homepage scene and scroll-responsive pass; independent liquid-metal sculpture and beveled holographic-pass prototypes on the motion-lab route. |
| Canvas 2D | Opening particle assembly. |

No two engines write the same transform on one element: the magnetic CTA uses GSAP quickTo against CSS translate custom properties, while the inner label has its own nested target. Three.js owns its mesh transforms. Route masks use WAAPI on overlay-only elements.

## Timing and choreography

Shared timings and easing are in src/lib/motion.ts. Short feedback is around 160–360 ms; section reveals and story movements are around 680–820 ms. The loader uses a readiness gate instead of an artificial minimum duration, with bounded image and scene waits. The opening may be skipped by button or Escape.

The homepage sequence moves from image and mark to headline, then through a three-step event story, posters, feature cards, CTA and footer. The footer draws a rule, settles the mark, and reveals its content when it approaches the viewport. Different route destinations use different overlay shapes: auth liquid, editor portal, analytics horizontal wipe, public event pixel grid, confirmation image, and workspace panels. Dashboard cards and metrics stagger into place; analytics chart paths and capacity bars draw on data load; section insertion/removal and reorder use layout transitions in the builder.

## Quality, accessibility, and failure handling

- The reduced-motion preference bypasses the opening, suppresses scroll choreography and Lenis, disables route overlays, and leaves text, controls and static artwork available.
- Mobile uses responsive images, a lower particle count and non-WebGL illustrations. The cinematic opening still runs with a reduced particle count; the event poster narrative returns to a vertical list and touch scrolling stays native. The standalone pass uses its CSS foil treatment on compact/coarse-pointer devices.
- Device memory, hardware concurrency and Save-Data influence quality selection through getMotionQuality().
- Event listeners, GSAP timelines, ScrollTriggers, Lenis ticker subscriptions, Anime.js instances and Three.js resources are cleaned up on teardown.
- The route transition has no effect on direct load, refresh or the first client path. Interrupted WAAPI animations are canceled; reduced-motion and missing-WAAPI cases use ordinary navigation.
- Cancelled confirmation remains a neutral, separate server-rendered state. Decorative effects do not expose attendee data.
- If an optional animation chunk or WebGL renderer fails, content remains available. The liquid prototype has a CSS fallback shape.

## Known implementation limits

Lenis is enabled only on the desktop marketing homepage, not app routes. Route overlays cover the incoming page because App Router navigation has already committed when the pathname effect runs; they do not snapshot outgoing page content. The liquid sculpture and beveled pass are experimental comparison studies, not replacements for the deployed hero. Motion lab is a public development/demo route. The application-wide control library, all requested typography treatments, and 12 separate route recording files are not complete; one combined browser recording covers each requested flow category.

See docs/ANIMATION_INVENTORY.md for per-effect triggers and verification status; docs/WEBGL_ARCHITECTURE.md for rendering details.
