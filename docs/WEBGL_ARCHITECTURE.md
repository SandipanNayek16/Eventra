# EVENTRA WebGL architecture

> Historical report. See the [current creative performance review](CREATIVE_PERFORMANCE_V3.md) and [production checks](PRODUCTION_VERIFICATION.md) for the December 12–13 revision.

Reviewed 12 December 2026. Eventra currently has one production-facing Three.js scene on the marketing homepage and two independent experimental studies on /motion-lab: a liquid-metal sculpture and a beveled holographic pass. The homepage artwork morphs between a chrome portal sculpture and a holographic pass; it remains the selected production composition. The studies compare separate materials and forms, not a claim that the art direction is finished.

## Production homepage scene

- The hero scene is a lazy React Three Fiber island, instantiated only for suitable desktop browsers while the hero approaches the viewport.
- One render loop owns the shader, portal/pass morph, pointer inertia, ambient animation and camera changes. It pauses while out of view or the document is hidden.
- The existing implementation uses generated environment/pass textures, a physical shell, a foil shader, pointer response and scroll progression. The texture is decorative and contains no registration details.
- Coarse pointer, mobile, constrained-device, reduced-motion and WebGL failure states use CSS art and the event photograph. WebGL is not required to navigate or read the site.

## Independent liquid sculpture study

- LiquidSculptureStudy runs only after the motion-lab page mounts and dynamically imports Three.js.
- A subdivided icosphere uses a MeshPhysicalMaterial and a generated equirectangular studio-light environment; a small custom vertex shader patch adds slow deformation.
- Pointer input changes target orientation; inertial interpolation softens the motion. The canvas uses a capped pixel ratio, low-power context request and adaptive antialiasing.
- ResizeObserver updates camera aspect and drawing size. Cleanup cancels frames and releases the observer, listeners, geometry, materials, texture and renderer.
- Reduced motion renders one still frame. A CSS material study sits behind the canvas if WebGL initialization fails.

## Independent holographic pass study

- HolographicPassStudy lazy-imports Three.js after the motion-lab route mounts and uses its own renderer/context.
- A rounded extruded shape with segmented bevel uses MeshPhysicalMaterial and a generated equirectangular studio environment. A separate foil layer, generated CanvasTexture artwork, and custom GLSL sheen sit above the shell.
- Pointer tilt is smoothed with frame-based interpolation. The camera leaves room for the card tilt in its wide stage; compact/coarse-pointer devices use the layered CSS pass.
- The generated QR-like scan mark is illustrative only and does not encode a ticket or attendee record.
- ResizeObserver, pointer/media listeners, animation frames, geometry, materials, generated textures, environment map and renderer are cleaned up on teardown. Reduced motion renders one static WebGL frame.
- Browser evidence: `docs/creative-frontend/motion-lab-desktop.png` and `docs/creative-frontend/recordings/creative-motion-v2.webm`.

## Performance and safety boundaries

- No new canvas, WebGL context, external texture request or continuous GPU loop is added to organizer pages.
- The isolated study must be checked against real WebGL hardware before production use; a successful build alone does not prove shader compilation on all GPUs.
- Do not put personal attendee names, ticket QR data or other private content into the generated scene textures.
