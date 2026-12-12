# EVENTRA creative reference matrix

Reviewed 12 December 2026. These references informed interaction principles and visual direction; Eventra's implementation is original product code. No component source was copied. Several sites are interactive catalogs, so this review records what was accessible in their public pages rather than claiming a full source audit.

| Reference | Observed direction | Eventra application | License / access note |
| --- | --- | --- | --- |
| [StackBits component catalog](https://stackbits.dev/docs/components) and [Shine Button](https://stackbits.dev/docs/shineButton) | Tactile controls, mask cursor, pixel carousel, text treatments, horizontal scroll components | Spring magnetic link, route pixel reveal, horizontal poster story, replayable kinetic type | Public docs reviewed. Used as visual inspiration. |
| [React Bits component catalog](https://reactbits.dev/get-started/index) and [Split Flap Text](https://reactbits.dev/text-animations/split-flap-text) | Masked headings, particle text, split flap, SVG stroke, shuffle and text pressure | Particle mark assembly, SVG trace, deterministic glyph scramble, split character entrances | Public demo/docs reviewed. No source copied. |
| [Aceternity UI catalog](https://ui.aceternity.com/components) and [Magnetic Button](https://ui.aceternity.com/components/magnetic-button) | Magnetic feedback, image masks, scroll expansion and WebGL liquid imagery | GSAP quickTo magnetic CTA, clipped routes, poster expansion, independent liquid sculpture study | Public catalog and documentation reviewed. Some components/interactions require paid access; no gated code copied. |
| [Animmaster Lib](https://animmasterlib.dev/) | Public examples grouped into scroll, mouse, transitions, WebGL and text categories | Effect categories guided the reference matrix and motion lab | Public catalog reviewed; paid source access is not assumed. No source copied. |
| [21st.dev community components](https://21st.dev/community/components) | Live community discovery including media expansion, shader, image accordion and motion footer | Homepage image expansion, horizontal story, footer choreography | Public catalog reviewed. No community source copied. |
| [Awwwards](https://www.awwwards.com/) | User-supplied creative direction: cinematic photography, layered type, scroll narrative and material-rich interaction | Editorial homepage, scroll-linked story, kinetic opening, two different 3D studies | Direct site fetch was blocked in the research browser; the supplied references and screenshots provide the direction. No copied work. |
| [Existing reference project](https://frontend-task-forge.vercel.app/) | User-provided comparison target | No assumptions based on inaccessible source | The reference site did not load in the research browser, and no source repository was provided. Source inspection remains unverified. |

## Design decisions

- Treat animation as a visual hierarchy: one primary movement per section and small feedback for controls.
- Keep routing immediate and let the overlay animate after navigation, so browser history and redirects remain owned by Next.js.
- Keep original data and semantic text outside visual-only transformations.
- Prefer native scrolling when the smoother cannot start, on touch-sized screens, and for reduced-motion users.
- Never use success animation for cancelled registration states.
- Keep the interactive animation lab as a development/demo route; it is not part of organizer workflows.
