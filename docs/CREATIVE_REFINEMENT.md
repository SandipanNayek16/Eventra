# Creative refinement

This pass preserves the existing EVENTRA layout, content, workflows and palette. The original references informed the art direction. No paid templates were copied.

## Motion architecture

| Surface | Engine and lifecycle |
| --- | --- |
| Brand opening | Canvas 2D samples only the wordmark bounds. The particle frame loop ends after convergence or cancellation. Keyboard, visibility, pagehide and preference listeners are removed on completion. The 1.5-second deadline remains. |
| Hero | A cached WebGL2 probe releases its temporary context and rejects known software renderers. Three.js loads after the opening and visibility checks. The frame clock pauses offscreen and in hidden tabs. Cleanup disposes geometry, materials, textures and renderer. Context loss shows artwork while restoration rebuilds the scene. |
| Marketing | GSAP ScrollTrigger and Lenis share the marketing clock. The motion scope removes triggers, ticker callbacks and scroll listeners on teardown. Native scrolling remains available for touch and reduced motion. Hero headings stay outside the scroll transforms. |
| Route navigation | The existing coordinator uses Web Animations API masks, image handoffs and short workspace fades. It cancels animations on interruption, history navigation and preference changes. |
| Workspace | Motion handles metric values and component transitions. SVG and CSS handle chart drawing, ticket lighting and native control feedback. Charts retain keyboard exploration and a data table. Capacity without configured places has an explanatory state. |
| Optional React Bits | Dynamically loaded effects use the shared capability gate. Visibility and frame sampling limit graphics work; context or shader failures select a fallback. Existing upstream notices remain in [the license](licenses/react-bits.txt). |

Lite uses a reduced-resolution Three.js scene on supported desktop hardware. Mobile, coarse-pointer, reduced-motion, save-data and unavailable or software WebGL use the existing artwork. Sustained poor cadence at the lowest hero quality switches to artwork. A browser that hides renderer information cannot reliably identify software rendering.

## Reference decisions

[MotionSites](https://motionsites.ai/) informed layered composition and cinematic handoffs. [React Bits](https://reactbits.dev/) informed selective typography, lighting and control feedback. Its [license](https://github.com/DavidHDev/react-bits/blob/main/LICENSE.md) includes a Commons Clause restriction on redistribution of the components themselves. Existing pinned adaptations retain their notice.

[StackBits](https://stackbits.dev/docs/components), [Aceternity](https://ui.aceternity.com/components), [21st](https://21st.dev/community/components) and [Animmaster](https://animmasterlib.dev/) were reviewed for interaction patterns. No additional component code was imported from those catalogs. Awwwards was unavailable to the browsing tool.

## Evidence

The [capture script](../scripts/capture-creative-refinement.mjs) records a local browser session and desktop/mobile screenshots. The [before capture](creative-refinement-evidence/before/home.png) uses revision `964fc26` and the [after capture](creative-refinement-evidence/after/home.png) uses this workspace. Both captures used `EVENTRA_CAPTURE_SIMULATED_GPU=1` to permit the shader on a software renderer for visual comparison. This override exists only in the capture script. Browser captures cannot establish physical GPU performance. Use the isolated Playwright setup for authenticated workflow tests.
