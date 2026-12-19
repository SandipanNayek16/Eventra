# Creative refinement verification

The application and test revision is `68551d4e62bfdb662e0ed1adfc0840463bd5378d`. This report was recorded on 19 December 2026 on Windows, Node.js 24.11.1 and Playwright Chromium 159.0.8154.6. The documentation commit follows the tested application revision.

## Checks

| Check | Result |
| --- | --- |
| `npm run lint` | Passed |
| `npm run typecheck` | Passed |
| `npm run test` | 90 tests passed across 22 files |
| `npm run build` | Passed |
| `npm run test:e2e` | 37 passed, 3 skipped |
| `npm run profile:production` | Passed after updating the profiler to accept the supported graphics fallback |
| `npm run smoke:production` | Passed |
| `npm run motion:inventory` | 100 records generated |

The skipped browser tests require opt-in evidence or hardware conditions. The smoke test used a unique local SQLite database and local SMTP capture. It checked registration, PDF download, QR credential separation and analytics. No hosted database was accessed.

## Local production comparison

One run per revision used the same Chromium installation and isolated databases. The baseline was `964fc26e8076453a9b2d4c73fa8bef0a5893f4ce` in a separate worktree. Its build used a temporary workspace-root setting for the shared dependencies and an absolute isolated SQLite path for the smoke harness. The baseline rendered WebGL in the browser environment, while the refined application selected the artwork fallback for software graphics. The numbers therefore describe the selected experiences and are not a controlled hardware shader comparison.

| Measurement | Before | After |
| --- | ---: | ---: |
| Cold homepage LCP | 152 ms | 140 ms |
| Cold homepage CLS | 0.00141 | 0.00212 |
| Cold JS transfer | 467,630 bytes | 284,701 bytes |
| Morph p95 frame interval | 16.8 ms | 16.7 ms |
| Morph intervals above 25 ms | 7 / 189 | 0 / 190 |
| Peak WebGL drawing-buffer pixels | 439,569 | 0 |
| Throttled homepage LCP | 1,544 ms | 1,348 ms |
| Mobile workspace p95 frame interval | 16.8 ms | 33.4 ms |
| Chart interaction duration observed | 40 ms | 56 ms |

The mobile workspace result warrants another run on physical devices. Browser event durations are local interaction observations and cannot establish field INP. GPU timer measurements were unavailable for the refined fallback. Physical GPU quality, screen-reader behavior and hosted performance remain to be verified on real devices and in production.

## Visual evidence

The [before](creative-refinement-evidence/before/home.png) and [after](creative-refinement-evidence/after/home.png) screenshots and [before recording](creative-refinement-evidence/before/home-scroll-login.webm) and [after recording](creative-refinement-evidence/after/home-scroll-login.webm) show the local experience. These visual captures deliberately simulated a hardware renderer identity to render the sculpture on software WebGL. They do not measure hardware performance. Additional screenshots in the evidence directories cover opening, scrolling, login and mobile.
