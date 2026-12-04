# Round 8 Status — Watch the Village Camera Return

Base commit: `2b74966`

| Item | Status | Commit | Evidence |
| :--- | :--- | :--- | :--- |
| R8-1 | DONE | `9747d8f` | Added `endWatchVillage()` in `src/game3d/components/CinematicCamera.jsx` clearing `isWatchingVillageRef`, `watchVillageEndTimeRef`, resetting follow-farmer orbit targets (`0.0, 0.32, 5.8`), and calling `setIsWatchingVillage(false)`. Wired to 6s timer expiry, `rotate`/`pitch`/`pointerdown`/`KeyR`, `seasonPhase` changes, `burnState` leaving `consequence`, `isRewinding`, context `isWatchingVillage === false`, and unmount. `finishSeason()` in `src/game3d/context/Game3DContext.jsx` also clears `isWatchingVillage` and `watchVillageProgress`. |
| R8-2 | DONE | `9747d8f` | Gated the village look-target branch in `CinematicCamera.jsx` on `isWatchingVillageRef.current && watchVillageEndTimeRef.current > 0 && now <= watchVillageEndTimeRef.current`, and adjusted mobile decision look target to `(-1.8, 0.0, 11.2)` so the look target remains within 2.5m of the farmer. |
| R8-3 | DONE | `9747d8f` | Audited `burnState`, `cinematicMode`, `hasUserInteractedRef`, `isEasingPhaseRef`, and `activeAlternative`; added `prevAltRef` transition cleanup in `CinematicCamera.jsx` to restore follow-farmer target yaw/pitch/distance when leaving an alternative outside `decision`. |
| TESTS | DONE | `9747d8f` | Created `e2e/watch-village-return.spec.js` (timer expiry return + negative control `> 20m` during watch, Continue -> Next Season -> decision screen framing + screenshots, What else? rewind return). Passed 6/6 on `Phone (360x640)` and `Desktop (1366x768)`. Verification suite (`watch-village-return`, `rewind-state`, `burn-phone-layout`, `camera-stability`, `camera-modes`, `alt-sequences` on `360x640` & `1366x768`): 15/16 passed (`camera-stability` hit `0.5276m` vs `< 0.5m` on Phone in the combined run, and passed at `0.4840m` on immediate Phone re-run). `npm run lint`: 0 errors; `npm test`: 70/70 passed. |
