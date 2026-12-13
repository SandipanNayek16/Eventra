# EVENTRA V4 performance comparison

Measured on 13 December 2026. Each cell gives the median and [minimum to maximum] across three local production runs of each application build. V3 used ed264bf and the V4 measurement harness. V4 used a7dbffa. The independent pilot and original V3 captures are excluded.

## Results and limits

Median morph p95 fell from 33.4 to 16.8 ms. Across all three runs, intervals longer than 25 ms fell from 91/571 (15.9%) to 20/567 (3.5%). Individual V4 runs had 13, 2 and 5 such intervals out of 189 each. The first still had a 33.3 ms p95. The result meets the target in aggregate, with intermittent stalls still possible. Median cold JS increased by 5,923 bytes. Throttled startup missed 2.5 seconds and its p95 interval rose from 50.1 to 66.6 ms. Heap after navigation rose from 10.7 to 12.0 MiB.

## Method

Run npm run profile:production against a local production build with isolated SQLite and loopback SMTP. These runs used Windows headless Chromium 159.0.8154.6 at 1440 by 900. Throttling used 4x CPU slowdown, 90 ms latency, 500000 bytes/s down and 125000 up. The builds were measured at separate times on the same machine. The scroll script covers the full transformation and reversals, scaling distance from 34% to 95% of viewport height. The sequences compare the same progress range at different scroll speeds.

Intervals measure browser animation callbacks. No GPU timer or parallel compilation extension was available here. Trace DroppedFrame entries can span tracks. Heap samples depend on garbage collection. A zero event duration can indicate no reported sample. Morph and hover restart frame sampling, while navigation can include earlier document frames. Builder navigation starts a fresh document. Videos demonstrate appearance only. These results do not predict sustained performance on physical phones or all GPUs.

## Overview

| Metric | V3 | V4 |
|---|---:|---:|
| Cold intro removed, ms | 1516.3 [1507.7 to 1525.1] | 1308.4 [1300.6 to 1392.3] |
| Throttled intro removed, ms | 2685.3 [2682.3 to 2702.8] | 2680.8 [2430.3 to 2704.0] |
| Cold scene ready, ms | 1966.3 [1957.7 to 1975.1] | 1750.5 [1741.7 to 1925.6] |
| Warm scene ready, ms | 506.2 [497.3 to 530.9] | 489.3 [473.9 to 529.3] |
| Cold JS, bytes | 450898 [450898 to 450898] | 456821 [456821 to 456821] |
| Cold CLS | 0.00169 [0.00169 to 0.00169] | 0.00169 [0.00141 to 0.00237] |
| Cold shader warm-up, ms | 17.3 [17.3 to 19.0] | 17.5 [16.2 to 24.3] |
| Morph intervals over 25 ms, % | 15.8 [14.2 to 17.8] | 2.6 [1.1 to 6.9] |
| Peak buffer pixels | 1212201 [1212201 to 1212201] | 439569 [439569 to 439569] |
| Peak triangles per clear | 26450 [26450 to 26450] | 6722 [6722 to 6722] |
| Draws in final sampled frame | 4 [4 to 4] | 4 [4 to 4] |
| Morph texture creation calls, cumulative | 6 [6 to 6] | 6 [6 to 6] |
| Cold shader compile calls | 6 [6 to 6] | 6 [6 to 6] |
| Post-navigation heap, MiB | 10.7 [10.7 to 13.0] | 12.0 [12.0 to 12.0] |

## Cold

| Metric | V3 | V4 |
|---|---:|---:|
| p50 ms | 16.7 [16.7 to 16.7] | 16.7 [16.7 to 16.7] |
| p90 ms | 33.3 [33.3 to 33.3] | 16.7 [16.7 to 16.8] |
| p95 ms | 33.4 [33.3 to 33.4] | 16.8 [16.8 to 33.3] |
| p99 ms | 83.3 [66.7 to 100.0] | 66.7 [66.6 to 83.4] |
| Long tasks | 2.0 [2.0 to 2.0] | 2.0 [2.0 to 3.0] |
| Long task ms | 235.0 [216.0 to 235.0] | 156.0 [153.0 to 258.0] |
| Worst observed event ms | 0.0 [0.0 to 0.0] | 0.0 [0.0 to 0.0] |
| Script ms | 93.4 [93.3 to 96.9] | 78.4 [77.9 to 188.5] |
| Heap MiB | 8.3 [8.2 to 8.4] | 8.1 [8.1 to 8.1] |
| DroppedFrame entries | 25 [25 to 26] | 7 [7 to 13] |

## Warm

| Metric | V3 | V4 |
|---|---:|---:|
| p50 ms | 16.7 [16.7 to 16.7] | 16.7 [16.7 to 16.7] |
| p90 ms | 33.3 [33.3 to 33.4] | 16.7 [16.7 to 16.7] |
| p95 ms | 33.4 [33.4 to 33.4] | 16.8 [16.7 to 16.8] |
| p99 ms | 116.7 [116.6 to 116.7] | 50.0 [50.0 to 50.0] |
| Long tasks | 1.0 [1.0 to 1.0] | 1.0 [1.0 to 1.0] |
| Long task ms | 125.0 [116.0 to 125.0] | 58.0 [56.0 to 59.0] |
| Worst observed event ms | 0.0 [0.0 to 0.0] | 0.0 [0.0 to 0.0] |
| Script ms | 44.2 [41.2 to 44.3] | 36.1 [34.6 to 44.9] |
| Heap MiB | 11.4 [11.2 to 11.5] | 11.7 [11.6 to 11.7] |
| DroppedFrame entries | 23 [23 to 24] | 4 [4 to 5] |

## Slow

| Metric | V3 | V4 |
|---|---:|---:|
| p50 ms | 16.7 [16.7 to 16.7] | 16.7 [16.7 to 16.7] |
| p90 ms | 49.9 [33.4 to 50.0] | 16.8 [16.8 to 16.8] |
| p95 ms | 50.1 [50.1 to 50.1] | 66.6 [50.0 to 66.7] |
| p99 ms | 149.9 [133.4 to 150.0] | 149.9 [116.7 to 150.0] |
| Long tasks | 8.0 [8.0 to 8.0] | 8.0 [7.0 to 9.0] |
| Long task ms | 1108.0 [1086.0 to 1136.0] | 981.0 [969.0 to 1290.0] |
| Worst observed event ms | 0.0 [0.0 to 0.0] | 0.0 [0.0 to 0.0] |
| Script ms | 307.0 [301.6 to 324.1] | 317.5 [279.5 to 371.4] |
| Heap MiB | 7.8 [7.8 to 7.9] | 8.0 [8.0 to 8.1] |
| DroppedFrame entries | 51 [51 to 53] | 35 [30 to 39] |

## Morph

| Metric | V3 | V4 |
|---|---:|---:|
| p50 ms | 16.7 [16.7 to 16.7] | 16.7 [16.7 to 16.7] |
| p90 ms | 33.3 [33.3 to 33.3] | 16.8 [16.7 to 16.8] |
| p95 ms | 33.4 [33.4 to 33.4] | 16.8 [16.8 to 33.3] |
| p99 ms | 50.0 [50.0 to 50.1] | 33.3 [33.3 to 33.5] |
| Long tasks | 1.0 [1.0 to 2.0] | 0.0 [0.0 to 1.0] |
| Long task ms | 95.0 [91.0 to 138.0] | 0.0 [0.0 to 61.0] |
| Worst observed event ms | 0.0 [0.0 to 0.0] | 0.0 [0.0 to 0.0] |
| Script ms | 93.4 [87.2 to 105.2] | 71.1 [68.5 to 89.2] |
| Heap MiB | 11.1 [10.0 to 12.0] | 12.6 [12.5 to 12.6] |
| DroppedFrame entries | 40 [37 to 43] | 6 [3 to 15] |

## Hover

| Metric | V3 | V4 |
|---|---:|---:|
| p50 ms | 16.7 [16.7 to 16.7] | 16.7 [16.7 to 16.7] |
| p90 ms | 16.7 [16.7 to 16.7] | 16.7 [16.7 to 16.7] |
| p95 ms | 16.7 [16.7 to 16.7] | 16.7 [16.7 to 16.7] |
| p99 ms | 16.8 [16.7 to 16.8] | 16.8 [16.7 to 16.8] |
| Long tasks | 0.0 [0.0 to 0.0] | 0.0 [0.0 to 0.0] |
| Long task ms | 0.0 [0.0 to 0.0] | 0.0 [0.0 to 0.0] |
| Worst observed event ms | 0.0 [0.0 to 0.0] | 0.0 [0.0 to 0.0] |
| Script ms | 26.2 [25.5 to 27.1] | 15.5 [15.4 to 18.7] |
| Heap MiB | 12.1 [11.0 to 13.0] | 13.4 [13.3 to 13.4] |
| DroppedFrame entries | 0 [0 to 1] | 0 [0 to 1] |

## Navigation

| Metric | V3 | V4 |
|---|---:|---:|
| p50 ms | 16.7 [16.7 to 16.7] | 16.7 [16.7 to 16.7] |
| p90 ms | 16.7 [16.7 to 16.8] | 16.8 [16.7 to 33.3] |
| p95 ms | 33.3 [33.3 to 33.3] | 33.3 [33.2 to 33.4] |
| p99 ms | 116.6 [116.6 to 116.6] | 33.4 [33.4 to 50.1] |
| Long tasks | 2.0 [2.0 to 2.0] | 1.0 [1.0 to 1.0] |
| Long task ms | 254.0 [234.0 to 264.0] | 57.0 [56.0 to 58.0] |
| Worst observed event ms | 0.0 [0.0 to 0.0] | 0.0 [0.0 to 0.0] |
| Script ms | 103.1 [99.5 to 115.3] | 88.5 [88.1 to 100.1] |
| Heap MiB | 10.7 [10.7 to 13.0] | 12.0 [12.0 to 12.0] |
| DroppedFrame entries | 23 [22 to 23] | 14 [13 to 22] |

## Workspace

| Metric | V3 | V4 |
|---|---:|---:|
| p50 ms | 16.7 [16.7 to 16.7] | 16.7 [16.7 to 16.7] |
| p90 ms | 33.4 [33.3 to 33.4] | 33.3 [33.3 to 33.4] |
| p95 ms | 50.0 [49.9 to 66.7] | 50.0 [33.3 to 50.0] |
| p99 ms | 50.0 [49.9 to 66.7] | 50.0 [50.0 to 99.9] |
| Long tasks | 0.0 [0.0 to 0.0] | 1.0 [0.0 to 1.0] |
| Long task ms | 0.0 [0.0 to 0.0] | 51.0 [0.0 to 52.0] |
| Worst observed event ms | 56.0 [48.0 to 56.0] | 48.0 [48.0 to 56.0] |
| Script ms | 90.0 [82.4 to 91.6] | 78.0 [75.3 to 108.8] |
| Heap MiB | 13.6 [13.6 to 13.6] | 13.8 [13.5 to 13.8] |
| DroppedFrame entries | 12 [12 to 12] | 12 [10 to 15] |

## Registration

| Metric | V3 | V4 |
|---|---:|---:|
| p50 ms | 16.7 [16.7 to 16.7] | 16.7 [16.7 to 16.7] |
| p90 ms | 16.7 [16.7 to 16.8] | 16.7 [16.7 to 16.7] |
| p95 ms | 16.8 [16.7 to 33.3] | 16.8 [16.7 to 33.3] |
| p99 ms | 33.3 [33.3 to 33.4] | 33.4 [33.4 to 49.9] |
| Long tasks | 0.0 [0.0 to 0.0] | 0.0 [0.0 to 0.0] |
| Long task ms | 0.0 [0.0 to 0.0] | 0.0 [0.0 to 0.0] |
| Worst observed event ms | 48.0 [48.0 to 64.0] | 48.0 [48.0 to 64.0] |
| Script ms | 52.5 [50.7 to 54.2] | 65.2 [63.5 to 74.0] |
| Heap MiB | 7.8 [7.8 to 7.8] | 7.8 [7.8 to 7.9] |
| DroppedFrame entries | 6 [2 to 7] | 4 [3 to 5] |
