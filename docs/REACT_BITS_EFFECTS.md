# React Bits effects

The existing TypeScript and CSS adaptations in `src/components/react-bits` originate from [React Bits](https://github.com/DavidHDev/react-bits) revision `e3c1ea9d2202df96f8a276b3249d998c56a9b956`. The upstream [MIT with Commons Clause notice](licenses/react-bits.txt) applies to the retained source.

| Effect | Placement and fallback |
| --- | --- |
| Fluid Glass and Ferrofluid | Optional desktop authentication artwork. Static artwork remains underneath. |
| Text Pressure | Homepage heading. A semantic static heading is available. |
| Slosh Gauge | Dashboard capacity. Static SVG liquid gauge with an accessible meter when unavailable. |
| Circular Gallery and Flying Posters | Optional event gallery views. A keyboard-accessible photo strip and grid remain available. |
| Scroll Stack | Optional template view. Grid remains available with reduced or subtle workspace motion. |
| Lanyard and Tear Ticket | Optional decorative confirmation preview. Sample artwork contains no private ticket credentials. |
| Spotlight Card, Specular Button, Shiny Text, Scroll Reveal and related control effects | Adapted CSS and existing controllers in `selective-motion.css` and workspace components. Native controls retain their semantics. |

The graphics probe excludes known software renderers. Additional GPU surfaces are disabled for Lite graphics and subtle or reduced workspace motion. Context loss and shader failures select a fallback. A bounded visible-frame sample can also select a fallback under sustained frame pressure.

[MotionSites](https://motionsites.ai/) is a visual reference for composition and transitions. No paid templates were copied. [React Bits](https://reactbits.dev/) provides the upstream effect references.

Physical GPU and mobile-device performance remain subject to device-specific verification. See [test results](TEST_RESULTS.md) for the latest run.
