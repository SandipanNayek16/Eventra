# Product motion refinement

## Chart cursor refinement

Dashboard and event analytics charts now share a spring-driven crosshair. Pointer and touch positions snap to real data points, and keyboard range controls expose the selected date and count. Reduced motion and subtle workspace settings move the cursor immediately. SVG coordinate conversion accounts for the rendered chart dimensions.

The focused browser checks cover keyboard selection, reduced motion and event analytics. The application and test source correspond to Git tree `43f8d247f0aa07a82bb4d51579f3e73073484a84`, excluding documentation and existing workspace evidence.

Lint, type checking, 95 unit tests, the production build and smoke test passed. The final full browser run passed 38 tests, skipped four and failed two existing registration tests. One failure logged a Prisma transaction error (P2028), and the other received HTTP 500 before timing out. Both registration tests passed when rerun separately, as did the two focused chart and upload/template tests. The full run remains recorded as having two failures.

## Follow-up refinements

The follow-up adds cancellable, byte-based upload progress to event banners, logos and structured section images. A processing state remains visible until storage confirms the upload. Organization logo uploads already report progress.

Template cards now hand their matching artwork to the preview header during navigation. Reduced motion and subtle workspace motion skip the decorative handoff. Authentication buttons show pending and server-confirmed success states. Organization save feedback and appearance selection transitions use the same restrained feedback styling.

The follow-up source corresponds to Git tree `137bc3846c811a35cd587a3d1c19b7d45b472c93`, built from the checkout identified below and the changed application files, tests and assets. Documentation is excluded. Lint, type checking, 95 unit tests, the production build and production smoke test passed. The full browser suite passed 40 tests with four skipped, including the new authentication, template and upload flow. The local measurements below describe the earlier refinement tree.

## Scope

The existing EVENTRA identity, dashboard layout, navigation, event workflows, API contracts and database schema are preserved.

- The welcome ticket uses separate SVG layers, spring-based pointer tracking, restrained perspective, reflected light and responsive placement.
- KPI values animate on first introduction and subsequent changes. Existing surface lighting is reused, with SVG sparklines and progress feedback.
- Dashboard and analytics charts retain their last successful results during requests. Stale requests are cancelled. The dashboard snapshot supplies the default chart and refreshes with the other metrics.
- Capacity uses one calculation for the heading and gauge, including unconfigured, invalid and fractional values. Slosh Gauge remains optional with an SVG fallback.
- The workspace adds typed, dismissible notices, directional calendar headings, event skeletons, and actual rendered template previews. Builder storage failures have an explicit state.
- The opening limits particle-mask sampling work. Existing graphics capability detection and route transitions remain in place.

## Verification

The starting checkout was `025b41c647df9c41cd1d3b43bf4358e96f8080e9`, a descendant of the brief's `964fc26e8076453a9b2d4c73fa8bef0a5893f4ce`. The tested application source and assets correspond to Git tree `3caa8efea2fdc28d1e5ba4d6afdaee87b39d4212`, constructed from the checkout plus the changed source, tests, ticket layers and template assets. Documentation and pre-existing workspace evidence are excluded from this tree. No commit or deployment was made.

Lint, TypeScript, 92 unit tests and the production build passed. The full Playwright suite passed 39 tests with four skipped. Three skips are opt-in evidence captures and one requires a confirmed hardware WebGL renderer. The template capture was also run successfully with its opt-in enabled. The local production smoke test passed with an isolated database and local mail server, including registration, ticket download, analytics and separated ticket credentials.

The targeted browser test creates its own organization, publishes an event and registers an attendee. It checks mobile artwork placement, chart retention through rapid range changes and keyboard palette navigation. The opt-in template capture test produced previews from the existing template pages.

## Local production measurements

The before and after runs used the same production profiling script, local Chromium, viewport scenarios and isolated smoke fixtures. Each row is one run. Elapsed time includes scripted actions and a fixed wait. Frame values are browser animation-frame intervals in milliseconds. The interaction figure is the profiler's worst observed interaction duration in milliseconds.

| Scenario | Elapsed before / after | Frame p95 before / after | Interaction before / after |
| --- | ---: | ---: | ---: |
| Dashboard | 906 / 876 | 16.8 / 16.8 | 0 / 0 |
| Command palette | 963 / 949 | 16.8 / 16.7 | 56 / 48 |
| Chart | 907 / 906 | 16.7 / 16.7 | 56 / 48 |
| Calendar | 706 / 693 | 16.8 / 16.8 | 40 / 40 |
| Builder | 766 / 761 | 16.8 / 16.8 | 40 / 40 |
| Mobile dashboard | — / — | 16.7 / 16.7 | 32 / 32 |

All six scenarios recorded zero long tasks in both runs. CLS was zero except for the builder at approximately 0.00019 in both runs. The mobile scenario had one frame above 25 ms in each run. The separate after-run workspace startup sample had a 66.7 ms p95 and two frames above 25 ms. These short local samples do not establish a general speed improvement. Raw results are in [before](motion-product-refinement/measurements/before/) and [after](motion-product-refinement/measurements/after/).

## Browser evidence

- [Empty desktop](motion-product-refinement/empty-desktop.png) and [empty mobile](motion-product-refinement/empty-mobile.png)
- [Populated desktop](motion-product-refinement/populated-desktop.png) and [populated mobile](motion-product-refinement/populated-mobile.png)
- [Dashboard interaction recording](motion-product-refinement/dashboard-interaction.webm)

## Limitations

The automated browser environment does not establish hardware WebGL performance or visual fidelity on physical GPUs. Graphics fallback and reduced-motion behavior are covered by browser tests. The ticket and chart refinements use lightweight layers and crossfades. Previous-period comparison is shown where the dashboard already supplies the corresponding data. The development browser logged image LCP advisories and hydration warnings showing Playwright's injected caret styling on inputs during screenshot capture. No production data or deployment configuration was changed.

Chart series changes still use crossfades. Cursor interpolation is described in the follow-up section above.

## GPU verification and production release

- Chromium, Chrome and Edge reported the NVIDIA GeForce RTX 4060 Laptop GPU through Direct3D 11 WebGL2 on this machine.
- The GPU-enabled Playwright suite passed 41 tests with 3 opt-in evidence captures skipped. The hardware context-loss fallback test passed.
- Lint, TypeScript, 95 unit tests and the production build passed.
- Vercel production deployment `dpl_FzoCgsuULT5L82GPvecWrq9PETZz` is Ready and serves https://eventra-event-techfest-2027.vercel.app/. The landing, login, signup, ticket artwork and Motion Lab returned HTTP 200. The unauthenticated dashboard redirected to login.
- The release was deployed from the local application source. GitHub was not updated.
