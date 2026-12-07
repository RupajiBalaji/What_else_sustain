# ROUND 12 STATUS

- **Base commit**: `3fdd536`
- **Implementation commit**: `15bbe42`
- **Nominal 8-pile tour duration** (`pileTour.test.js`): **`16.19s`** at `6.0 m/s` jog + `0.8 s` act (`straw_2 -> straw_8 -> straw_5 -> straw_3 -> straw_1 -> straw_4 -> straw_6 -> straw_7`)

## Status Table

| Item | Status | Real Commit | Evidence |
| :--- | :--- | :--- | :--- |
| **R12-1: No auto-completion** | **DONE** | `15bbe42` | Removed `tourCapTimerRef` (26s auto-skip) and 34s hard-cap auto-ignite-all from `Game3DContext.jsx`; kept 6s per-pile steering watchdog and added 90s `tourStuckPrompt` (`Skip Tour` highlight in `HUDOverlay.jsx`) without modifying any pile. Burn ends 8s after 8th pile is lit. Verified via 100s `freezeTourWalking=true` negative controls in `burn-pile-tour.spec.js` & `compost-pile-tour.spec.js`: **4/4 passed** on `Phone (360x640)` and `Desktop (1366x768)` (`0` piles lit/sprayed after 100s). |
| **R12-2: Faster tour (2-opt)** | **DONE** | `15bbe42` | Added 2-opt tour improvement in `src/game3d/state/pileTour.js`; `TOUR_WALK_SPEED = 6.0 m/s`, `TOUR_ACT_SEC = 0.8 s` with honest `Math.min(delta, 0.1)` integration. `node --test tests/unit/pileTour.test.js` passed (`1/1`), computed nominal tour duration **`16.19s`** (`<= 20s`). |
| **R12-3: Show the action (3/4 view & pixel check)** | **PARTIAL** | `15bbe42` | Added `fToPileYaw + 0.75` 3/4 camera angle in `CinematicCamera.jsx`, immediate `#00E5FF` mist emission in `CompostSprayEffect.jsx`, `disableTourEffects` toggle, and `e2e/helpers/pixelCheck.js`. R12-3 negative controls (`disableTourEffects=true`) passed **4/4** (`Phone` & `Desktop`). Main `burn-pile-tour` and `compost-pile-tour` tour tests failed on final `task-21406` run (polling after `450ms` screenshot wait saw `dist=2.55m` as farmer walked on, `2` compost piles in one poll, and `0` spray pixels at `(339,291)` on Phone). |
| **R12-4: Fix red specs** | **DONE** | `15bbe42` | `watch-village-return.spec.js` updated to assert `< 3.0m` village lock and wait up to `120s` for `watch-village-button` (justified: slow SwiftShader burn without auto-skip exceeds 45s): **6/6 passed** (`Phone` & `Desktop`). `burn-focus.spec.js` passed **2/2** (`Phone` 6s/14s: `41.25%`/`17.97%`, `minPileDist` `2.91m`/`9.73m`; `Desktop` 6s/14s: `24.48%`/`24.09%`, `minPileDist` `5.54m`/`3.19m`). |
| **R12-5: Test honesty audit** | **DONE** | `15bbe42` | Reverted Round 11 `clampedTourDt` frame-delta boost in `FarmerPlayer.jsx` back to honest `Math.min(delta, 0.1)`. Enforced `<= 2.35m` acting trigger in `FarmerPlayer.jsx` and `<= 2.5m` guard in `Game3DContext.onTourPileAct`. |

## Verification Summary (`Phone (360x640)` & `Desktop (1366x768)`)

- **`npm run lint`**: passed (`0` errors, 133 files).
- **`npm test`**: **75 / 75 passed** (17 suites, 0 failed, 0 skipped).
- **E2E Passing on both Phone & Desktop**:
  - `e2e/burn-focus.spec.js` (2/2)
  - `e2e/watch-village-return.spec.js` (6/6)
  - `e2e/bale-sell-sequence.spec.js` (2/2)
  - `e2e/burn-phone-layout.spec.js` (2/2)
  - `e2e/camera-modes.spec.js` (2/2)
  - `e2e/growing-banner.spec.js` (2/2)
  - `e2e/rewind-state.spec.js` (2/2)
  - `burn-pile-tour` / `compost-pile-tour` negative controls & T3 Skip/Rewind/Replay (8/8)
- **E2E Partial / Failing**:
  - `e2e/burn-pile-tour.spec.js` main tour test (Phone & Desktop, `dist=2.55m` due to `450ms` screenshot wait in polling loop)
  - `e2e/compost-pile-tour.spec.js` main tour test (Phone `0` spray pixels at `(339,291)`; Desktop `2` piles in one poll)
  - `e2e/alt-sequences.spec.js` (Phone: `compost @ 5s` `minColliderDist=3.20m < 3.5m`; Desktop: `compost @ 12s` `heightPct=59.24% > 40%`)
  - `e2e/walk-after-season.spec.js` (Phone passed; Desktop timed out at `45000ms` waiting for burn end under slow SwiftShader without auto-skip)
