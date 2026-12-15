# Selective motion refinement

The existing layouts, brand palette, typography and sculpture remain in place. The pass refines the opening, selected route transitions, dashboard artwork, capacity display and optional gallery and ticket experiences.

## Changes

- BrandOpening keeps its canvas particles, stagger and existing deadline. Letter reflections move during the existing reveal.
- CreativeRouteTransition retains its persistent coordinator and adds a short intermediate frame to authentication reveals. Event handoffs retain the selected image.
- Workspace motion preferences and system reduced motion control decorative effects. Subtle mode keeps short feedback and removes the heavier GPU effects. Lite and reduced graphics settings disable additional GPU surfaces.
- GraphicsSurface handles context loss and explicit initialization and shader failures. It samples a bounded window of visible frame intervals and falls back when at least a quarter exceed 32 ms. Browser frame pressure can include work unrelated to the effect.
- Authentication retains its static artwork beneath the optional graphics. The dashboard ticket gains a restrained reflection and keeps real metrics and sparklines. The capacity display falls back to a static SVG liquid gauge with an accessible numerical value.
- Gallery item data stays stable while the lightbox is open. Unsupported graphics use a keyboard-accessible photo strip. Missing images have a visible placeholder.
- Template Scroll Stack remains optional. The grid is available in reduced and subtle workspace modes. The decorative ticket uses sample artwork and remains separate from admission and QR data.

## References

[MotionSites](https://motionsites.ai/) informed the visual direction. [React Bits](https://reactbits.dev/) informed the existing selective effects. No new animation dependency was added. See [React Bits effects](REACT_BITS_EFFECTS.md) for source and license details.

## Evidence and limits

Local before and after captures are in [motion-refinement-evidence](motion-refinement-evidence/). Verification results are recorded in [TEST_RESULTS](TEST_RESULTS.md). Browser timing does not establish physical GPU performance or hosted behavior.
