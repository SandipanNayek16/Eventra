# GPU and frame pacing review

The production hero retains three chrome leaves. Each vertex now shares arc, wave, ridge and bevel calculations between position and tangent derivatives. The tangent cross product follows the bend without evaluating the entire surface three times. The edges use a derivative-scaled feather. Alpha-to-coverage depends on actual multisampling. Explicit Ultra can request MSAA at context creation. Quality changes preserve that context, so an existing session can retain its initial antialiasing policy.

| Mode | Grid per leaf | Points | Maximum DPR | Pixel budget |
|---|---:|---:|---:|---:|
| Lite | 56 x 20 | 72 | 0.75 | 320,000 |
| Balanced | 56 x 20 | 168 | 1 | 440,000 |
| High | 88 x 30 | 260 | 1.35 | 990,000 |
| Ultra | 88 x 30 | 360 | 2 | 1,800,000 |

Native display density and area both constrain resolution. The lighter tiers omit fine rings. Ticket detail is deferred until visible and the photograph lens rejects work outside the ripple. Resting draws are spaced at least 80 ms apart where possible. Lite and the settled ticket can sleep. Hidden and offscreen scenes pause.

Auto begins at Balanced. A rolling 48-interval window checks cadence every six samples. The controller considers p95, average, missed refreshes and runs of three intervals above 1.6 times the target. It accounts for fast displays, requires sustained healthy timing for promotion (4.2 seconds) and separates changes with cooldowns to limit oscillation.

## Local production observations

Peak submitted triangles fell from 26,450 to 6,722 and sampled framebuffer area from 1,212,201 to 439,569 pixels. The final sample showed four draw calls and six cumulative texture creations. These are workload proxies. Shader time could not be isolated on the test renderer. The combined changes include both lower starting resolution and less geometry, so the [timing comparison](PERFORMANCE_COMPARISON_V4.md) cannot assign the gain to a single optimization. Inspect the Balanced and High edge stills at native size when assessing the resolution tradeoff.
