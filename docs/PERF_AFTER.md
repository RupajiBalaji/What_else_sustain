# Performance After Optimization (Round P — After)

Measured on commit `6507e01` using `?perf=1&noFpsFallback=1` and `PerformanceObserver` (`longtask`) in headless Chromium.

> [!NOTE]
> **Software Rendering Notice**: All frame-rate and frame-time numbers below were measured under **headless Chromium software WebGL rendering** (SwiftShader), **not** a real mobile or laptop GPU. Do **not** treat these numbers as proof that 30+ fps targets are met on physical hardware without on-device GPU profiling.

## 1. Bundle & Load Time

- **Total `dist/assets/` size**: `2,385.67 KB` (split into parallel chunks)
  - `vendor-three-*.js`: `729.04 KB` (`192.22 KB` gzip) — split from R3F/Drei
  - `vendor-r3f-*.js`: `476.27 KB` (`151.65 KB` gzip) — parallel chunk
  - `FarmScene-*.js`: `331.79 KB` (`92.23 KB` gzip)
  - `index-*.js`: `103.84 KB` (`30.51 KB` gzip) — **down 34.5%** from `158.51 KB` after lazy-loading Lite mode
- **Intro Page (`/`) Initial Transferred KB** (before Enter / 3s idle prefetch): **`115.23 KB`** (down from **`382.94 KB`**, `-69.9%`; `vendor-three`, `vendor-r3f`, and `FarmScene` are NOT preloaded or fetched until 3s idle or Enter hover/click)
- **L1 Landing Redesign Transferred JS+CSS+Fonts** (measured in `e2e/landing-visual.spec.js` before Enter / 3s idle prefetch): **`147.46 KB`** (within the `150 KB` budget; `IntroPage` JS `4.54 KB` gz + CSS `2.68 KB` gz; `hero.webp` **`44.5 KB`** <= `100 KB`; step WebP assets `11.1–43.5 KB` <= `80 KB`)
- **Time to Start button**: **`820 ms`** (Phone `360x640`, down from `4,126 ms`), **`1,006 ms`** (Desktop `1366x768`, down from `6,112 ms`)
- **Time to First Interactive (`in-world-choice-panel`)**: **`6,607 ms`** (Phone `360x640`, down from `9,388 ms`), **`15,135 ms`** (Desktop `1366x768`, down from `16,232 ms`)

## 2. Per-Scenario Runtime Metrics

### Phone (`360x640`, `medium` / `low` tier, shadows off)

| State | Draw Calls | Triangles | Geometries | Textures | JS Heap | Avg Frame | p95 Frame | Max Frame | Long Tasks (>50ms) | Software FPS |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Idle Farm | 80 | 41,318 | 89 | 7 | 14 MB | 48.2 ms | 54.4 ms | 61.7 ms | 45 (4,743 ms) | 20.7 |
| Walking (`W`) | 72 | 40,458 | 89 | 7 | 14 MB | 48.8 ms | 57.4 ms | 64.5 ms | 16 (878 ms) | 20.5 |
| Burn | 95 | 43,282 | 99 | 7 | 14 MB | 51.2 ms | 63.9 ms | 71.1 ms | 32 (1,871 ms) | 19.5 |
| Happy Seeder | 111 | 42,392 | 471 | 7 | 14 MB | 49.5 ms | 54.5 ms | 74.1 ms | 16 (836 ms) | 20.2 |
| Mulch | 100 | 42,356 | 443 | 7 | 14 MB | 48.3 ms | 52.5 ms | 53.4 ms | 16 (912 ms) | 20.7 |
| Bale & Sell | 122 | 47,852 | 565 | 7 | 14 MB | 49.6 ms | 56.3 ms | 63.4 ms | 42 (2,222 ms) | 20.2 |
| Compost | 104 | 48,884 | 639 | 7 | 14 MB | 48.1 ms | 52.0 ms | 53.8 ms | 23 (1,203 ms) | 20.8 |

### Desktop (`1366x768`, `high` tier, 512px shadows)

| State | Draw Calls | Triangles | Geometries | Textures | JS Heap | Avg Frame | p95 Frame | Max Frame | Long Tasks (>50ms) | Software FPS |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Idle Farm | 189 | 121,466 | 87 | 9 | 12 MB | 212.0 ms | 245.4 ms | 245.4 ms | 50 (16,565 ms) | 4.7 |
| Walking (`W`) | 169 | 119,698 | 87 | 9 | 12 MB | 217.0 ms | 260.3 ms | 260.3 ms | 11 (2,572 ms) | 4.6 |
| Burn | 252 | 129,418 | 98 | 9 | 12 MB | 228.2 ms | 355.0 ms | 355.0 ms | 36 (8,832 ms) | 4.4 |
| Happy Seeder | 253 | 129,808 | 192 | 9 | 12 MB | 214.6 ms | 250.8 ms | 250.8 ms | 35 (8,285 ms) | 4.7 |
| Mulch | 225 | 128,940 | 104 | 9 | 12 MB | 258.8 ms | 328.4 ms | 328.4 ms | 31 (8,316 ms) | 3.9 |
| Bale & Sell | 275 | 134,318 | 138 | 9 | 12 MB | 232.9 ms | 286.4 ms | 286.4 ms | 39 (9,717 ms) | 4.3 |
| Compost | 242 | 134,338 | 118 | 9 | 12 MB | 238.7 ms | 275.0 ms | 275.0 ms | 31 (8,444 ms) | 4.2 |

## 3. Key Measured Improvements (Phone `360x640`)

- **First-burn worst-frame stall (`maxFrameMs`)**: `922.7 ms` -> **`71.1 ms`** (`-92.3%`)
- **Time to Start button**: `4,126 ms` -> **`820 ms`** (`-80.1%`)
- **Idle draw calls / triangles**: `134 calls / 73,090 tris` -> **`80 calls / 41,318 tris`** (`-40.3%` calls, `-43.5%` tris)
- **Burn draw calls / triangles**: `147 calls / 76,748 tris` -> **`95 calls / 43,282 tris`** (`-35.4%` calls, `-43.6%` tris)
- **Software WebGL FPS (Phone)**: `13.4` (idle) / `6.2` (burn) -> **`20.7`** (idle) / **`19.5`** (burn)

## 4. Idle React Re-Render Rate (`?perf=1`, Round 9 R9-4)

Measured at idle on the Season 1 decision screen (`Phone 360x640`, 6 samples at 500 ms intervals via `window.__WES_RENDER_STATS__`):

- **Before (`nearestPileInfo` updated every ~80 ms & `reportFps` updated state at 4 Hz under `?perf=1`)**:
  - `HUDOverlay` renders/sec: `4–5` (`[5, 5, 4, 4, 5, 5]`)
  - `FarmScene` renders/sec: `4–5` (`[5, 5, 4, 4, 5, 5]`)
- **After (`0.5 m` distance bucket & `10°` angle bucket in `FarmerPlayer.jsx` + `reportFps` state scoped to `showFps`)**:
  - `HUDOverlay` renders/sec: **`0–1` (steady state `0/s`)** (`[1, 1, 0, 0, 0, 0]`) — meets `< 3/s` target
  - `FarmScene` renders/sec: **`0–1` (steady state `0/s`)** (`[1, 1, 0, 0, 0, 0]`) — meets `< 3/s` target
