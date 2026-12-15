# React Bits effects

The components in `src/components/react-bits` are based on the [React Bits source](https://github.com/DavidHDev/react-bits) at revision `e3c1ea9d2202df96f8a276b3249d998c56a9b956`. The upstream license is included in [react-bits.txt](licenses/react-bits.txt).

The application loads effects through `CreativeEffects` and `TemplateWorkspace`. WebGL effects are gated on WebGL 2 and motion preferences. Known software renderers use the static fallback to avoid blocking interaction during shader compilation. Gallery modes and the decorative ticket preview are optional. The grid, ticket download and QR code remain available independently. Mobile authentication retains its static artwork.

Text Pressure supports a heading element choice, an empty font URL for locally hosted typography and a narrower range of font variation for readability. The other upstream sources are retained in their TypeScript and CSS variants. Upstream source is excluded from ESLint to keep its updates reviewable, and remains covered by TypeScript and the production build.

GPU shader availability can vary even when WebGL 2 is available. Browser and physical-device profiling is still needed for representative GPU hardware.
