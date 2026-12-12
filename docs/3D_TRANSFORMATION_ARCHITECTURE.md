# From folded chrome to an event pass

## Art selection

The production hero uses an open fold made of three polished leaves. The alternative fan had a shallower overlapping silhouette. The front and angled captures showed a clearer opening in the fold against the concert lights. Both use the same shader and geometry budgets. The visual decision does not establish a performance advantage for either variant. The new production design was profiled after selection.

To review both candidates, serve the build on 127.0.0.1 port 3271 and run `node scripts/render-posters.mjs`. This offline tool writes front, angled, hero and intermediate frames to outputs/art and regenerates the two transparent WebP fallbacks in public/art. Preserve-drawing-buffer and uniform overrides are confined to capture and browser tests.

## Reversible geometry

The scroll input is the vertical offset divided by 34% of viewport height, clamped to zero through one. Lenis may interpolate scrolling. The shader and mobile poster sample the resulting position directly. A reversal immediately retraces the progression while gentle material movement follows elapsed time.

| Interval | Motion |
| --- | --- |
| Rest | Three twisted leaves follow a circular arc. Varying curvature catches the key and rim lights. |
| 0–0.30 | The layers separate in depth and drift laterally. |
| 0.14–0.79 | Arc curvature and twist unwind while the sheet gains width. The camera pulls out and arcs to give the edges room. |
| 0.52–0.95 | The rounded distance field and two stub notches grow continuously. A derivative-based edge width and alpha-to-coverage soften the boundary. |
| 0.55–0.97 | The backings converge beneath the printed face while retaining depth separation. |
| 0.58–1 | The camera approaches and narrows its field of view. The pass settles with subtle pointer flex. |

The vertex shader evaluates neighboring points on the same deformed surface to compute tangents and the normal. Back faces flip their lighting normal. The Fresnel input is clamped before exponentiation. A procedural studio reflection function supplies broad and narrow lights without fetching an HDR texture or building a PMREM. ACES tone mapping, a moving spectral band, fine foil lines and a canvas print layer finish the pass. The artwork contains no live ticket credentials.

## Rendering lifecycle

A local poster and real HTML ship first. After the opening, an idle callback and viewport observation gate the Three.js import. The renderer, geometry and artwork are prepared across frames. The small concert texture decodes independently. Shader warm-up precedes the first two successful renders. The poster only fades once those renders succeed. The lens interpolates position, velocity and strength independently and leaves the render list once settled.

| Tier | DPR | Points | Surface grid |
| --- | --- | --- | --- |
| Ultra | 1.5–2.0 | 360 | 116 × 38 |
| High | 1.35 | 260 | 116 × 38 |
| Balanced | 1 | 168 | 56 × 22 |
| Low | 0.7 | 72 | 56 × 22 |

Ultra requests antialiasing, full particles and advanced foil detail. The adaptive controller samples active frames. Five consecutive intervals of 29 ms or longer trigger a fast reduction. Thirty-frame averages handle milder pressure. Recovery needs twelve consecutive healthy windows. Idle rendering is capped separately and excluded from these decisions. The goal is 60 Hz on capable hardware.

Offscreen and hidden scenes unsubscribe. The route coordinator suspends tick delivery during a transition. On disposal, the abort signal stops listeners and stale async work, the resize observer disconnects and a set disposes each owned resource once. Context loss, shader errors, blocked WebGL, compact screens, coarse input, data saver and reduced motion have matched poster paths. See the [measured resource calls](PERFORMANCE_COMPARISON_V3.md).
