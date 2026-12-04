# Performance Round Status (Round P: Smoothness First)

Base commit: `a367e66`

> [!NOTE]
> All FPS and frame-time measurements were collected under headless Chromium **software WebGL** rendering (not a physical mobile/laptop GPU).

| ID | Status | Commit | Before | After | Notes |
| :--- | :--- | :--- | :--- | :--- | :--- |
| P1 | DONE | `820e42f` | Phone 13.4 fps / 134 calls; Desktop 4.5 fps / 188 calls | — | Recorded baseline in `docs/PERF_BEFORE.md` with `?perf=1` & `longtask` observer. |
| P2 | DONE | `af0d6b0` | Phone idle 134 calls / 73k tris | Phone idle 80 calls / 41k tris | Capped DPR (`1.0` Low, `<=1.5` phones/High), shadows off on Low/Medium (`512px` High), gated pointLights to High, shared bale/worm geometries. |
| P3 | DONE | `65e6263` | Per-frame `new THREE.Color()` in sky/sun/soil; unconditional context `setFps` | Zero `useFrame` Color allocs; FPS state throttled to `<=4Hz` only when visible | Removed per-frame GC churn in `WorldEnvironment.jsx` & `SoilCutawayCrossSection.jsx`. |
| P4 | DONE | `62cf96c` | `index` `158.5 KB`; `tStartBtn` 4.1s/6.1s; `vendor-three` 1.2 MB | `index` `103.8 KB`; `tStartBtn` 0.8s/1.0s; `three`+`r3f` split | Split `three` & `r3f`, lazy-loaded Lite mode, replaced fake timer in `LoadingScreen.jsx` with honest `useProgress()`. |
| P5 | DONE | `add5ec5` | 10s upgrade, 24/32fps threshold, no tier in `?perf=1` | 3s stable upgrade (`>=36fps`), `<22fps` downgrade, 8s cooldown, tier in `?perf=1` | Added hysteresis & cooldown in `PerformanceGovernor.jsx`; added `perf-tier-value` to `MemoryStatsOverlay.jsx`. |
| P6 | DONE | `6507e01` | First-burn `maxFrameMs`: 922.7 ms (Phone) / 640.4 ms (Desktop) | First-burn `maxFrameMs`: 71.1 ms (Phone) / 355.0 ms (Desktop) | Hoisted `SHARED_FLAME_MATERIAL` + `ShaderPrewarmer` `gl.compile` + `gl.initTexture` behind loading screen. |
| P7 | DONE | `7c673eb` | — | `docs/PERF_AFTER.md` + `e2e/perf-caps.spec.js` + `tests/unit/perfCaps.test.js` | Recorded after-numbers with software-rendering disclaimer; added draw-call & particle-cap regression tests. |
| P8 | DONE | `e8b3c33` | — | Full 6-viewport suite run at end | Reported below and in `docs/PERF_ROUND_STATUS.md`. |
