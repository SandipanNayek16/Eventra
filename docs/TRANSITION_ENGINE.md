# Route transition engine

The root layout owns one persistent CreativeRouteTransition. The former page template no longer remounts the coordinator. A transparent, non-intercepting host exists at rest with no child nodes.

## Navigation lifecycle

1. AppLink receives Next's onNavigate for normal same-origin navigation, including keyboard activation. Existing cancellation handlers take precedence. Same-path links, hashes, downloads, modified clicks, external destinations and reduced motion keep ordinary link behavior.
2. The coordinator clears an interrupted run, chooses the destination effect and captures the source bounds and image before any navigation. EventLandingRenderer marks the published hero with data-event-transition-image. The confirmation transition reads its resolved background at registration success. It never reads a credential from the picture or fetches a second copy of the event record.
3. One surface enters over the outgoing page. Its Web Animations completion or a 400 ms fallback commits the push or replace exactly once. A later activation supersedes a pending exit. If animation setup fails, navigation continues.
4. The persistent layout observes the committed pathname and starts the reveal on the next frame. This means the destination shell can render, including its loading state. The reveal does not await data requests or media decoding. A 2.5 s guard releases the host on a slow or failed transition.
5. Completion, unmount, pagehide and history traversal cancel the animations and timers, remove all children and clear the frame pause. Escape and a change in motion preference complete pending navigation without waiting. Browser history restoration, hard loads and framework redirects retain native behavior.

## Destination mapping

| Destination | Surface | Artwork |
| --- | --- | --- |
| Login or signup | Liquid | Expanding ellipse over the source photograph where available |
| Public event | Pixel | 8 × 6 staggered blocks |
| Confirmed registration | Event | The outgoing event image expands and resolves toward the pass |
| New event or preview | Portal | Circular reveal from the activated control |
| Analytics or participants | Editorial | Horizontal wipe below navigation |
| Dashboard, organization or editor | Dashboard | Short directional sweep below navigation |
| Other internal pages | Panels | Five offset vertical shutters |

The workspace timings are 80 + 130 ms. Other transitions use 175 + 265 ms plus stagger, excluding network time. Panel and pixel containers remain transparent so the page is visible between the moving children. Only the chosen surface is allocated. The overlay has pointer-events disabled and is hidden from assistive technology.

## Maintenance

The component owns the lifecycle and the keyframes. The associated route-motion.css owns placement, surface colors and the reduced-motion guard. Use AppLink for new internal links and useRouteNavigation for successful mutations. A direct router redirect remains appropriate for an invalid session. The registration and creative-performance browser specs check the outgoing event image, surface isolation, transparent containers, rapid replacement, back and forward, reduced motion and cleanup.
