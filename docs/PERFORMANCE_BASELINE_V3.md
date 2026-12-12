# EVENTRA production baseline

Measured 12 December 2026 before the redesign on main at da4e1cf9c688cea1028b2edf05cb6f3f6eb7e1ed. See [the comparison](PERFORMANCE_COMPARISON_V3.md) for the revised build.

## Method

- A local Next.js production build ran on loopback, with SQLite migrations on a new database and a local SMTP sink. One run per scenario, headless Chromium 159.0.8154.6, Windows, 1440 × 900. Each sample includes observer and DevTools overhead. Physical GPU, field INP, refresh rate and real network delivery remain unmeasured.
- Cold used a new browser context. Warm reused its cache and session. Both waited through the first live frame plus 600 ms. Slow used another new context with 4× CPU slowdown, 90 ms latency, 500,000 B/s down and 125,000 B/s up. All other runs used default CPU and network settings.
- Morph includes pointer movement across the image and reversible scripted scrolling, including rapid direction changes. Navigation includes three home-to-login activations and two history returns. The link is activated programmatically, so this does not time a physical click. Workspace records login, the dashboard and a full navigation to the builder with viewport changes. Registration submits a public form and waits for the ticket link. The baseline workspace and registration measurements were repeated on the same build after fixing a missing local proxy header in the harness.
- Frames are requestAnimationFrame intervals. DroppedFrame counts are Chrome trace events across tracks, not a direct measure of lost display refreshes. Max event is the largest observed interaction duration with Event Timing enabled at 16 ms. A dash means no observation. Frame and long-task arrays restart at morph. Navigation includes the warm document and the preceding interaction samples. Document metrics follow the current document, so workspace page metrics describe the final editor. CDP counters use the attached session. Do not sum overlapping categories.
- Parse and compile are aggregate durations of v8.parseOnBackgroundParsing and v8.compile in the trace. Image memory estimates use natural dimensions × four bytes for img elements. CSS backgrounds, texture residency and decoding overhead are excluded. JS is the sum of resource transferSize for .js files through sampling, including deferred scripts. Cache hits may contribute zero. LCP and layout shift are observations at sample end.
- WebGL counts track API calls. Upload and compiler calls are often asynchronous and the JS timer rounds many to zero. GPU execution time cannot be inferred from those calls. There are no baseline compiler phase marks. The old intro continued until 3920 ms despite the first scene being ready at 2321 ms.

## Frame and input samples

| Scenario | Intervals | Median ms | p95 ms | Over 25 ms | DroppedFrame entries | Long tasks | Long ms | Max event ms |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| cold | 42 | 16.7 | 733.3 | 13 | 222 | 6 | 3632 | — |
| warm | 60 | 16.7 | 33.3 | 3 | 18 | 1 | 261 | — |
| morph | 185 | 16.7 | 16.8 | 9 | 56 | 0 | 0 | — |
| navigation | 225 | 16.7 | 33.3 | 15 | 23 | 3 | 653 | — |
| slow | 41 | 16.7 | 2483.2 | 9 | 466 | 10 | 9378 | — |
| workspace | 20 | 16.7 | 116.6 | 2 | 13 | 0 | 0 | 56 |
| registration | 45 | 16.7 | 16.8 | 2 | 4 | 0 | 0 | 16 |

## Main thread and memory

| Scenario | Task ms | Script ms | Parse ms | Compile ms | Layout ms | Style ms | Heap MiB |
| --- | --- | --- | --- | --- | --- | --- | --- |
| cold | 3798.0 | 428.8 | 40.8 | 0.8 | 123.7 | 23.4 | 10.6 |
| warm | 441.9 | 298.5 | 0.0 | 0.3 | 9.7 | 19.6 | 17.0 |
| morph | 2682.7 | 127.2 | 0.0 | 0.0 | 6.7 | 179.2 | 12.8 |
| navigation | 875.8 | 668.0 | 0.0 | 0.0 | 33.3 | 25.8 | 18.6 |
| slow | 7728.4 | 815.4 | 55.7 | 3.8 | 395.5 | 111.0 | 9.0 |
| workspace | 353.3 | 116.2 | 15.1 | 6.3 | 78.4 | 26.9 | 13.9 |
| registration | 259.0 | 61.4 | 23.6 | 0.4 | 64.9 | 9.4 | 8.2 |

## Document and asset observations

| Scenario | FCP ms | LCP ms | CLS | JS bytes | Image MiB | Intro visible ms | Intro gone ms | Scene ready ms |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| cold | 196 | 196 | 0.00991 | 500271 | 16.7 | 253.9 | 3920.3 | 2320.5 |
| warm | 124 | 124 | 0.00000 | 0 | 16.7 | — | — | 429.7 |
| morph | 124 | 124 | 0.00392 | 0 | 16.7 | — | — | 429.7 |
| navigation | 124 | 124 | 0.00392 | 0 | 0.0 | — | — | 429.7 |
| slow | 1584 | 1584 | 0.00000 | 500271 | 10.2 | 1657.9 | 9824.3 | 9857.7 |
| workspace | 108 | 108 | 0.00083 | 13987 | 0.0 | — | — | — |
| registration | 44 | 164 | 0.00042 | 265260 | 0.3 | — | — | — |

## WebGL calls

| Scenario | Textures +/− | Buffers +/− | Programs +/− | texImage2D | compileShader | linkProgram |
| --- | --- | --- | --- | --- | --- | --- |
| cold | 10/0 | 82/0 | 11/0 | 9 | 22 | 11 |
| warm | 10/0 | 82/0 | 11/0 | 9 | 22 | 11 |
| morph | 10/0 | 82/0 | 11/0 | 9 | 22 | 11 |
| navigation | 30/8 | 246/164 | 33/18 | 27 | 66 | 33 |
| slow | 10/0 | 82/0 | 11/0 | 9 | 22 | 11 |
