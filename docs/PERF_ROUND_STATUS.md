# Performance Round Status (Round P: Smoothness First)

Base commit: `a367e66`

| ID | Status | Commit | Before | After | Notes |
| :--- | :--- | :--- | :--- | :--- | :--- |
| P1 | DONE | `HEAD` | Phone 13.4 fps / 134 calls; Desktop 4.5 fps / 188 calls (software WebGL) | — | Recorded baseline in `docs/PERF_BEFORE.md` with `?perf=1` & `longtask` observer. |
| P2 | NOT DONE | — | — | — | Render cost: DPR cap, shadows, instancing/merging, post-processing, lights, culling. |
| P3 | NOT DONE | — | — | — | Per-frame waste: zero `useFrame` allocations, throttled DOM updates, pooled particles. |
| P4 | NOT DONE | — | — | — | Load time: lazy 3D scene, split Three chunk, honest progress bar. |
| P5 | NOT DONE | — | — | — | Tier governor: phones start Low, 3s stable upgrade, hysteresis, tier in `?perf=1`. |
| P6 | NOT DONE | — | — | — | Stalls: pre-warm shaders behind loading screen, eliminate first-burn stall & geometry leak. |
| P7 | NOT DONE | — | — | — | Proof: `docs/PERF_AFTER.md` + draw-call/particle cap regression test. |
| P8 | NOT DONE | — | — | — | Final report & full 6-viewport suite. |
