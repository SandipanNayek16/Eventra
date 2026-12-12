# EVENTRA creative performance comparison

Measured 12 December 2026 on the local production build of codex/creative-performance. The [baseline](PERFORMANCE_BASELINE_V3.md) defines scenario boundaries, counters and hardware limitations. Each cell below is a single observed result. Timing from navigation start includes hydration.

| Metric | Before | After |
| --- | --- | --- |
| Cold intro removed | 3920 ms | 1515 ms |
| Throttled intro removed | 9824 ms | 2628 ms |
| Cold scene ready | 2321 ms | 1949 ms |
| Warm scene ready | 430 ms | 515 ms |
| Cold long tasks | 6 / 3632 ms | 2 / 205 ms |
| Cold JS transferred | 500271 B | 450716 B |
| Morph p95 | 16.8 ms | 33.4 ms |
| Heap after repeated navigation | 18.6 MiB | 9.8 MiB |

Cold startup improved. The poster remained available during shader warm-up. The warm visit skipped the full-screen opening in both builds, although the new live frame arrived 85 ms later. On the throttled run the browser had more images decoded at sampling time. The 16.67 ms target remains a goal. The redesigned morph retained a 16.7 ms median but exceeded 25 ms on 30 of 190 samples, up from 9 of 185. This run started at ultra and stepped down to low. Worst observed event durations also rose on the builder and registration runs. Repeat on target devices before promotion.

The initial redesign had 66.6 ms morph p95. Reducing tessellation, removing redundant shading work and adjusting sustained frame pressure checks cut that to 33.4 ms on this machine. Navigation released 26 of 26 observed buffers and 9 of 9 programs. Texture create and delete calls include renderer internals. Context teardown and garbage collection are asynchronous, so one heap sample cannot prove absence of leaks.

## Startup timeline

| Mark | Cold ms | Throttled ms |
| --- | --- | --- |
| eventra:opening:start | 188.8 | 1295.4 |
| eventra:opening:exit | 1016.5 | 2130.9 |
| eventra:opening:done | 1500.3 | 2617.1 |
| eventra:webgl:start | 1850.8 | 3301.2 |
| eventra:webgl:compile | 1899.2 | 3390.3 |
| eventra:webgl:compiled | 1915.2 | 3421.8 |
| eventra:webgl:first-frame | 1938.6 | 3466.2 |

The cold compileAsync bracket measured 16.0 ms and the throttled bracket measured 31.5 ms. This is elapsed time around the warm-up API. Drivers without parallel compilation can defer work to rendering. The first-frame mark follows two successful renders. The scene-ready observation uses the next browser sample.

## Frame and input samples

| Scenario | Intervals | Median ms | p95 ms | Over 25 ms | DroppedFrame entries | Long tasks | Long ms | Max event ms |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| cold | 133 | 16.7 | 33.3 | 10 | 24 | 2 | 205 | — |
| warm | 55 | 16.7 | 33.4 | 5 | 21 | 1 | 108 | — |
| morph | 190 | 16.7 | 33.4 | 30 | 39 | 1 | 90 | — |
| navigation | 255 | 16.7 | 33.4 | 42 | 26 | 3 | 314 | — |
| slow | 153 | 16.7 | 50.0 | 28 | 43 | 7 | 835 | — |
| workspace | 19 | 16.7 | 83.3 | 2 | 14 | 1 | 65 | 72 |
| registration | 58 | 16.7 | 16.8 | 1 | 2 | 0 | 0 | 48 |

## Main thread and memory

| Scenario | Task ms | Script ms | Parse ms | Compile ms | Layout ms | Style ms | Heap MiB |
| --- | --- | --- | --- | --- | --- | --- | --- |
| cold | 985.6 | 82.7 | 28.8 | 0.5 | 103.1 | 18.4 | 6.7 |
| warm | 658.0 | 38.5 | 0.0 | 0.2 | 5.6 | 6.5 | 11.6 |
| morph | 2540.2 | 93.6 | 0.0 | 0.0 | 155.6 | 30.5 | 11.2 |
| navigation | 494.5 | 100.3 | 0.0 | 0.0 | 38.3 | 20.1 | 9.8 |
| slow | 2219.4 | 269.9 | 41.8 | 3.0 | 486.1 | 70.5 | 8.0 |
| workspace | 316.4 | 104.4 | 11.7 | 5.3 | 61.6 | 21.9 | 13.7 |
| registration | 216.4 | 48.5 | 20.6 | 0.4 | 52.5 | 9.0 | 7.8 |

## Document and asset observations

| Scenario | FCP ms | LCP ms | CLS | JS bytes | Image MiB | Intro visible ms | Intro gone ms | Scene ready ms |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| cold | 124 | 140 | 0.00169 | 450716 | 15.7 | 198.8 | 1515.4 | 1948.7 |
| warm | 84 | 84 | 0.00000 | 0 | 15.7 | — | — | 515.2 |
| morph | 84 | 84 | 0.00000 | 0 | 15.7 | — | — | 515.2 |
| navigation | 84 | 84 | 0.00000 | 0 | 0.0 | — | — | 515.2 |
| slow | 752 | 1552 | 0.00230 | 450716 | 15.7 | 1294.3 | 2627.6 | 3477.6 |
| workspace | 84 | 84 | 0.00274 | 31240 | 0.0 | — | — | — |
| registration | 68 | 156 | 0.03313 | 263421 | 0.3 | — | — | — |

## WebGL calls

| Scenario | Textures +/− | Buffers +/− | Programs +/− | texImage2D | compileShader | linkProgram |
| --- | --- | --- | --- | --- | --- | --- |
| cold | 5/0 | 6/0 | 3/0 | 7 | 6 | 3 |
| warm | 5/0 | 6/0 | 3/0 | 7 | 6 | 3 |
| morph | 6/0 | 14/0 | 3/0 | 7 | 6 | 3 |
| navigation | 16/4 | 26/26 | 9/9 | 21 | 18 | 9 |
| slow | 5/0 | 6/0 | 3/0 | 7 | 6 | 3 |

## Reproduction

Run npm ci, npm run build, then npm run profile:production. The harness starts its own server on loopback port 3200, creates a unique local SQLite database, captures sandbox mail and closes its processes. Keep ports free. The per-run directory under outputs/eventra-production-smoke-* contains summary JSON, screenshots and videos. Its traces subdirectory contains gzip-compressed Chrome traces for all seven scenarios. Keep those private because test credentials and payloads may appear in raw traces. The separate review folder outputs/creative-performance contains selected before and after media. Video cadence is independent of measured frame times.
