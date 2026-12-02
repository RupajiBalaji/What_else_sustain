# Performance Baseline (Round P — Before)

Measured on commit `a367e66` using `?perf=1&noFpsFallback=1` and `PerformanceObserver` (`longtask`) in headless Chromium (software WebGL rendering; absolute FPS reflects software rasterizer, not hardware mobile GPU).

## 1. Bundle & Load Time

- **Total `dist/assets/` size**: `2,386.28 KB`
  - `vendor-three-*.js`: `1,198.77 KB` (`341.67 KB` gzip)
  - `FarmScene-*.js`: `331.67 KB` (`91.93 KB` gzip)
  - `index-*.js`: `158.51 KB` (`43.62 KB` gzip)
  - `vendor-framer-*.js`: `146.34 KB` (`50.46 KB` gzip)
  - 3D GLB models (`truck`, `villager_1`, `house_3`, `house_2`, `house_1`, `tree_1`, `barn`): `376.50 KB`+ total
- **Time to Start button**: `4,126 ms` (Phone `360x640`), `6,112 ms` (Desktop `1366x768`)
- **Time to First Interactive (`in-world-choice-panel`)**: `9,388 ms` (Phone `360x640`), `16,232 ms` (Desktop `1366x768`)

## 2. Per-Scenario Runtime Metrics

### Phone (`360x640`, default `medium` tier)

| State | Draw Calls | Triangles | Geometries | Textures | JS Heap | Avg Frame | p95 Frame | Max Frame | Long Tasks (>50ms) | Software FPS |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Idle Farm | 134 | 73,090 | 90 | 6 | 13 MB | 74.6 ms | 90.7 ms | 100.6 ms | 93 (10,307 ms) | 13.4 |
| Walking (`W`) | 128 | 73,084 | 90 | 6 | 13 MB | 77.5 ms | 90.6 ms | 252.3 ms | 27 (2,107 ms) | 12.9 |
| Burn | 147 | 76,748 | 100 | 9 | 13 MB | 161.1 ms | 922.7 ms | 922.7 ms | 73 (6,667 ms) | 6.2 |
| Happy Seeder | 191 | 78,418 | 371 | 9 | 13 MB | 72.6 ms | 79.2 ms | 83.5 ms | 89 (6,424 ms) | 13.8 |
| Mulch | 165 | 77,886 | 580 | 9 | 13 MB | 71.2 ms | 79.7 ms | 82.1 ms | 94 (6,844 ms) | 14.0 |
| Bale & Sell | 202 | 84,874 | 914 | 9 | 13 MB | 72.7 ms | 82.1 ms | 124.0 ms | 94 (6,680 ms) | 13.8 |
| Compost | 169 | 84,414 | 1,159 | 9 | 13 MB | 73.0 ms | 85.3 ms | 94.6 ms | 89 (6,773 ms) | 13.7 |

### Desktop (`1366x768`, default `high` tier)

| State | Draw Calls | Triangles | Geometries | Textures | JS Heap | Avg Frame | p95 Frame | Max Frame | Long Tasks (>50ms) | Software FPS |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Idle Farm | 188 | 127,064 | 86 | 6 | 11 MB | 221.2 ms | 270.2 ms | 270.2 ms | 52 (17,345 ms) | 4.5 |
| Walking (`W`) | 166 | 125,260 | 86 | 6 | 11 MB | 226.7 ms | 282.7 ms | 282.7 ms | 9 (2,251 ms) | 4.4 |
| Burn | 249 | 135,424 | 97 | 9 | 11 MB | 305.2 ms | 640.4 ms | 640.4 ms | 31 (9,615 ms) | 3.3 |
| Happy Seeder | 252 | 135,406 | 191 | 9 | 11 MB | 222.3 ms | 263.2 ms | 263.2 ms | 39 (9,406 ms) | 4.5 |
| Mulch | 224 | 134,538 | 303 | 9 | 11 MB | 226.1 ms | 268.1 ms | 268.1 ms | 36 (9,274 ms) | 4.4 |
| Bale & Sell | 274 | 139,916 | 248 | 9 | 11 MB | 214.0 ms | 252.9 ms | 252.9 ms | 36 (8,616 ms) | 4.7 |
| Compost | 240 | 139,484 | 195 | 9 | 11 MB | 214.2 ms | 247.9 ms | 247.9 ms | 35 (8,477 ms) | 4.7 |

## 3. Top 10 Costs by Measured Impact

1. **First-burn shader compile & texture stall (`922.7 ms` phone / `640.4 ms` desktop)**: Triggering `burn` compiles fire/smoke shaders and uploads procedural textures on the first active frame.
2. **Real-time shadow map pass (`+60–80` draw calls, `+50k` triangles on Desktop/Medium)**: `shadows: true` on `medium` (Phone default) and `high` (Desktop default) doubles geometry draw passes.
3. **High draw call count in alternatives (`202–274` calls)**: Unmerged/un-instanced props, fence/boundary details, machinery, and active particle/effect meshes push draw calls above 200.
4. **Geometry growth across sequence switches (`90 -> 1,159` geometries on Phone)**: Switching between alternatives allocates new geometries without pooling/reusing or disposing cleanly.
5. **Large `vendor-three` (`1,198.77 KB`) + `FarmScene` (`331.67 KB`) bundle**: Delays Time to First Interactive (`9.4s` phone / `16.2s` desktop).
6. **High triangle count (`73k–85k` phone, `127k–140k` desktop)**: Driven by instanced crop/grass/tree densities plus shadows and post-effects on `medium`/`high`.
7. **Post-processing & complex water/wind shaders on `high`/`medium`**: `lightShafts`, `heatShimmer`, `filmGrain`, and `windVertexWave` add GPU fragment/vertex work.
8. **Per-frame `useFrame` work & allocations**: Multiple `useFrame` loops across scene components (`BirdsFlying`, `Villagers`, `FireSmokeSystem`, `FarmerPlayer`, `MemoryStatsSampler`) and `new THREE.Vector3()`/`new THREE.Euler()` allocations.
9. **Frequent DOM / React state updates**: `MemoryStatsOverlay` / HUD / `ConsequenceCallouts` / `PerformanceGovernor` updates during active sequences.
10. **Phone starts on `medium` instead of `low` (`PerformanceGovernor` waits 10s before downgrading)**: Causes initial 10s of heavy shadow/particle rendering on phones.
