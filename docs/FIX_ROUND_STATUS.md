# Fix Round 13 Status

- **Base commit**: `1bec202`

| Item | Status | Real Commit | Evidence | Failing Tests / Notes |
| :--- | :--- | :--- | :--- | :--- |
| **ITEM 1 — Homemaker dead end** | DONE | `dc9d40a` | Added `'homemaker'` to `VALID_ROLES`, `saveUserProfile`, and `validateProfileForm` in `src/utils/profileStorage.js`; added visible save-failure error (`data-testid="profile-submit-error"`) in `src/components/intro/ProfileGate.jsx`; `node --test tests/unit/profileAndFraming.test.js` `3/3` passed. | None |
| **ITEM 2 — Update stale specs for Hub** | DONE | `c50aa17` | Updated `e2e/intro-flow.spec.js`, `e2e/mode-choice.spec.js`, `e2e/landing-visual.spec.js` for `ProfileGate -> Hub -> ModeChoice`; `e2e/hub-flow.spec.js` `4/4`, `intro-flow` `4/4`, `mode-choice` `6/6`, `landing-visual` `3/4` on `360x640` & `1366x768` (`17/18` passed; Homemaker->Hub->Finder->Results screenshots captured). | `landing-visual` `T2(i)` on Desktop (`170.55 KB > 150 KB` before ITEM 3; `165.49 KB` after ITEM 3) |
| **ITEM 3 — Intro bundle size** | PARTIAL | `81807f0` | Dynamically imported `./questions/questions.json` via `loadQuestions()` in `src/content/index.js`; `npm run build` split `questions-DGPoGBgG.js` (`25.43 kB \| gzip: 6.61 kB`); intro path chunks sum `140.79 KB` gz; `check:boundaries` (`123` files) & `audit:content` green. | `e2e/landing-visual.spec.js` `T2(i)` wire measurement on Desktop was `165.49 KB` (`> 150 KB` limit). |
| **ITEM 4 — Content guard gap** | DONE | `7f14c0d` | Updated `scripts/audit_content.mjs` to reject English number words `two`..`ten` while allowing `"one"`; added passing/failing fixtures in `tests/unit/content/audit_content.test.js` (`18/18` passed); `audit:content` green. | None |
| **ITEM 5 — Round 12 leftovers** | PARTIAL | `d4738ae` | Fixed `CinematicCamera` tour framing (`!tour?.active` guard on `hasUserInteractedRef`), `StrawPiles` `getIgnitedPileScreenPos` camera matrix refresh + acting/last-ignited pile selection, and `startToDecision` race in `e2e/burn-pile-tour.spec.js` & `e2e/compost-pile-tour.spec.js`. Re-run on `Phone (360x640)` & `Desktop (1366x768)`: **`11/14` passed** (all `freezeTourWalking` 100s controls, all `R12-3` negative controls, all `T3` Skip/rewind/Replay KeyW walks, and Phone `compost-pile-tour` T2 & T4 passed). | 3 failing tests: (1) `[Phone (360x640)] burn-pile-tour.spec.js:48:3` (`6 < 250` flame pixels near `(184,300)`), (2) `[Desktop (1366x768)] burn-pile-tour.spec.js:48:3` (`0 < 250` flame pixels near `(736,356)`), (3) `[Desktop (1366x768)] compost-pile-tour.spec.js:47:3` (`0 < 10` spray pixels near `(733,350)`). |

## Final Verification (`d4738ae`)
- `npm run lint`: passed (`0` errors, `175` warnings across `170` files)
- `npm test`: `101/101` passed (`17` suites)
- `npm run check:boundaries`: passed (`123` files scanned)
- `npm run audit:content`: passed (`5` sources, `10` mistakes, `17` questions, `0` sims)
- `backend/.venv/Scripts/python.exe -m pytest backend/tests`: `32/32` passed

## NOT VERIFIED
- Remaining 4 Playwright viewports (`390x844`, `844x390`, `768x1024`, `1920x1080`) not run per round rules.
- Full Playwright E2E suite not run.
- Real phone hardware speed, live Render deployment, real Postgres database, and native `te`/`hi` translation accuracy.
