# Round 7 Status (Fix What Round 6 Missed)

Base commit: `0b08367`

| Item | Status | Commit | Evidence |
| :--- | :--- | :--- | :--- |
| R7-1 Unit Test ESM Imports | DONE | `c352b49` | Added `.js` to `./safeStorage.js` in `src/utils/profileStorage.js`; scanned 25 modules reachable from `tests/unit` (0 extensionless imports); `npm test` `70/70` passed. |
| R7-2 Light Intro & Idle/Hover Prefetch | DONE | `e7d8254` | Filtered `vendor-three`/`vendor-r3f`/`FarmScene` from `build.modulePreload`, split `vendor-react` & `preload-helper`, added 3s idle + Enter hover/focus prefetch; intro transferred KB dropped `382.94 KB` -> `115.23 KB` (`docs/PERF_AFTER.md`); `e2e/intro-flow.spec.js` (with negative control) passed on all 6 viewports (`12/12`). |
| R7-3 Intro Look & Clean Hero | DONE | `60f222c` | Removed desktop `body { padding: 20px 0 }` in `src/index.css` (`introTop === 0` asserted in `e2e/intro-flow.spec.js`); captured clean `public/intro/hero.jpg` (`92.3 KB`) via `?hideUi=1` with zero HUD/choice UI. |
| R7-4 Hygiene | DONE | `925d7a6` | Replaced `HEAD` with real commit hash `e8b3c33` in `docs/PERF_ROUND_STATUS.md`. |
| R7-5 Proof (Full 6-Viewport Suite) | PARTIAL | `60f222c` | `npm run lint` (0 errors), `npm test` (`70/70`), `pytest backend/tests` (`32/32`), Playwright 6-viewport suite **`185 passed, 1 failed`** (`Phone landscape (844x390)` `e2e/rewind-state.spec.js:4` failed at line 121). |
