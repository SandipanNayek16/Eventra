# Motion system

> Historical implementation snapshot. The creative motion layer changed after this overview; use [CREATIVE_FRONTEND_V2.md](CREATIVE_FRONTEND_V2.md), [MOTION_DESIGN_SYSTEM.md](MOTION_DESIGN_SYSTEM.md), and [ANIMATION_INVENTORY.md](ANIMATION_INVENTORY.md) for the current state and verified inventory.

Eventra uses one restrained motion language across the editorial homepage and organizer workflows. Shared timings and easing live in `src/lib/motion.ts`: 160 ms snap, 220 ms control feedback, 360 ms transitions, 680 ms reveals, and a 820 ms display entrance. CSS transitions and GSAP/Motion use matching ease curves.

## Marketing experience

- The Eventra mark and clipped headline establish the first entrance; body copy and calls to action follow in one GSAP timeline.
- A three chapter story connects event page creation, organizer awareness, and attendee registration. The copy progresses through ordinary scrolling beside a sticky visual stage. There is no pinned page or hijacked scroll.
- ScrollTrigger advances the visual panels, expands the masked photo, and adds a small hero image drift. Story copy remains visible without JavaScript.
- The hero scene is a custom React Three Fiber scene built from a polished knot, orbit rings, two extruded ticket shapes with Eventra artwork, responsive point lighting, pointer orientation, and slow ambient float.
- R3F and Three are imported only after a desktop hero approaches the viewport. The scene uses demand rendering with a 30 fps ambient invalidation cadence. Intersection Observer stops invalidation offscreen; returning to the hero resumes it.
- Mobile, reduced-motion, WebGL failure, and lost-context states use a CSS poster with no blank hero. The hero photograph has desktop/mobile image sources and high fetch priority; the story photograph is responsive and lazy loaded.
- Magnetic calls to action respond only to mouse/pen pointers; hover does not compete with their pointer translation.

## Application feedback

- App Router `template.tsx` adds a brief opacity transition on route entry without delaying navigation or introducing transforms that interfere with sticky content.
- Dashboard counts animate once to their loaded values. Existing event cards and controls use short hover, focus, pressed, and disabled feedback.
- Form focus states make the active field clear. Pending forms already disable repeat submission and expose their busy state through `aria-busy`.
- Publishing, closing, and reopening registration return an accessible status notice after the existing API succeeds. Registration success keeps its current server-rendered confirmation details and adds a staged entrance.

## Reduced motion and resource handling

- GSAP is dynamically imported only when `prefers-reduced-motion` allows motion. MatchMedia changes revert or enable the timeline and ScrollTriggers.
- The hero scene is not imported on mobile or while reduced motion is enabled. CSS stays visible if the JS chunk or WebGL context fails.
- Motion counters and confirmation notices respect the same preference. CSS transitions, route transitions, smooth scrolling, and story fades also disable or become static.
- The 3D loop is capped to 30 frames per second while visible and canceled when offscreen or unmounted. Canvas uses a 1.25 device-pixel-ratio cap and low-power context.
- Desktop screenshot review: 1440 × 1000. Mobile screenshot review: 390 × 844. `outputs/eventra-motion-review/performance.json` records a local production-build Chromium run: FCP was 144 ms desktop, 72 ms mobile, and 84 ms with reduced motion. Encoded JavaScript transferred was 442,518 bytes desktop (including the lazy R3F scene), 192,959 bytes mobile, and 151,931 bytes reduced motion. The desktop canvas became inactive after scrolling away and resumed on return; mobile and reduced-motion scenarios created no canvas. This is a local implementation measurement, not a field-user performance guarantee, and no pre-change performance baseline was captured.

## Reference and license review

The named libraries informed interaction direction; Eventra’s components and shader were authored for this product and no source snippets were copied.

| Reference | Review |
| --- | --- |
| [Aceternity UI](https://ui.aceternity.com/licence) | Its license distinguishes end-product use from redistribution of component source/templates. Used as visual reference only. |
| [React Bits](https://github.com/DavidHDev/react-bits/blob/main/LICENSE.md) | MIT plus Commons Clause: product use is permitted; selling or redistributing the components themselves is restricted. Used as an interaction reference only. |
| [StackBits](https://github.com/samitkapoor/stackbits/blob/main/LICENSE) | Repository source declares MIT. Used as a direction for tactile control response only. |
| [Animmaster Lib](https://animmasterlib.dev/) | The public catalog advertises paid bundles; a standard open-source component license is not listed on its site. No code copied. |
| [GSAP Standard License](https://gsap.com/community/standard-license/) | Reviewed for marketing-site use. |
| [Motion for React](https://motion.dev/docs/react) | Used for number count-ins, route state feedback, and registration success entrance. |
| [React Three Fiber](https://r3f.docs.pmnd.rs/) | Used for the lazy WebGL scene, demand rendering, pointer interaction, and visibility-aware lifecycle. |
