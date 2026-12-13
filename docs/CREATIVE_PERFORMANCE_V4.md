# EVENTRA V4 release review

Application a7dbffa, 13 December 2026. See [measured results](PERFORMANCE_COMPARISON_V4.md), [rendering decisions](3D_GPU_OPTIMIZATION.md) and [hosted checks](PRODUCTION_VERIFICATION.md).

## From sculpture to admission pass

One sticky scroll range spans 95% of viewport height (855 px at 900 px tall). The same progress drives typography, leaf deformation, framing, perspective and light in both directions. The opening 15% establishes the silhouette. The leaves separate in depth through 35%, unfold through about 68% and align from 65% to 88%. The last 15% resolves the ticket and passes a single highlight over the foil. Overlap keeps the camera moving during assembly.

Desktop hydration starts a 660 ms opening and 430 ms reveal. Compact timing is 500 and 360 ms. A 1.5 second deadline runs from hydration, so network and script work can still extend perceived startup. A matched poster stays until the first rendered scene. Seven intermediate WebP frames supplement the endpoints on compact displays. Reduced motion has a still presentation. The native graphics selector supports keyboard input and local preferences. Auto starts Balanced. Manual levels set the initial tier and cap adaptive promotion.

The route coordinator transfers the selected published event thumbnail from the dashboard into the destination. Authentication uses a photographic handoff. Published event presentation and metadata share a request-scoped lookup. Unpublished data stays out of social metadata. Availability refreshes on focus and periodically. The transactional registration check remains authoritative. Existing builder, dashboard and analytics workflows remain in place.

## Review and operations

Local checks covered a clean install, both Prisma schemas, lint, type checking, 83 unit tests, production build, SMTP smoke, 20 browser tests and 121 viewport checks. The local browser sweep preceded the final startup scheduling and hidden poster adjustments. [Linux CI](https://github.com/SandipanNayek16/Eventra/actions/runs/49076647953) passed on the application commit. No physical phone, screen reader or discrete GPU benchmark was performed.

Use the separate local review archive for before/after captures, forward and reverse footage, five progress stills per animated profile, mobile and reduced motion. Traces and local fixtures stay outside Git. For repeatability, use the production profiler and compare run distributions under the same conditions.

The monitoring component sends allowlisted numerical Web Vitals, startup, graphics, transition and request measurements to /api/metrics. The endpoint limits intake per instance and writes production logs. Samples are sparse and include only the first API timing per page. There is no long-term field-performance dataset in this report.

## Reference notes

[StackBits](https://stackbits.dev/docs/components), [React Bits](https://reactbits.dev/get-started/index), [Aceternity](https://ui.aceternity.com/components), [AnimMasterLib](https://animmasterlib.dev/) and [21st](https://21st.dev/community/components) informed the review of hover, typography and transition patterns. The implementation keeps the existing animation stack and original artwork. Direct visual review of TaskForge and Awwwards was unavailable.
