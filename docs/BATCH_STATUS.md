# Batch 1 Part A Status

- **Base commit**: `ed98c8a`

| Module | Status | Real Commit | Evidence | NOT VERIFIED |
| :--- | :--- | :--- | :--- | :--- |
| **A0 (L2.1)** | DONE | `b0a407b` | `npm run lint` (`0` errors), `check:boundaries` (`116` files), `audit:translations` (`352/352`), `build` (`1117` modules). | See BROWSER PASS A below (`mode-choice.spec.js` blocked by A3 Hub routing change). |
| **A1 (M1)** | DONE | `5c22521` | `check:module -- content` (`17/17`), `audit:content` (`5` sources, `10` mistakes, `17` questions), `lint` (`0` errors), `check:boundaries` (`117` files), `build` (`1117` modules). | Source URLs empty (`"URL to be confirmed by the founder"`); native `te`/`hi` review pending. |
| **A2 (M2)** | DONE | `77ed42e` | `check:module -- finder` (`5/5`), `lint` (`0` errors), `check:boundaries` (`122` files), `audit:content`, `build` (`finder` `7.06 KB` gz in `665d3d0`, `< 60 KB`). | Native `te`/`hi` review pending. |
| **A3 (M5)** | **DONE** (unblocked in R13) | `dc9d40a` | Unblocked in Fix Round 13 ITEM 1 (`dc9d40a`, `profileStorage.js` `'homemaker'` support) and ITEM 2 (`c50aa17`, `hub-flow` `4/4` pass including Homemaker -> Hub -> Finder -> Results on `360x640` & `1366x768`). | See `docs/FIX_ROUND_STATUS.md` for ITEM 3 (`165.49 KB` wire vs `150 KB`) and ITEM 5 (`11/14` tour tests). |
| **BROWSER PASS A** | PARTIAL | `c50aa17` | Re-run in Fix Round 13 ITEM 2 on `360x640` & `1366x768`: `hub-flow` `4/4`, `intro-flow` `4/4`, `mode-choice` `6/6`, `landing-visual` `3/4` (`17/18` passed). Screenshots captured for Hub, Finder question, and Finder results. | 4 other Playwright viewports not run per rules; `landing-visual` `T2(i)` Desktop `165.49 KB > 150 KB`. |
| **F1** | PARTIAL | `d0b6be2` | `getIgnitedPileScreenPos(preferredPileId)` + `CompostSprayEffect` visibility + settled/active sampling. `10/14` passed on `360x640` & `1366x768` (`Phone compost-pile-tour` `3/3`, all `freezeTourWalking` `100s` & `R12-3` neg controls passed). | 4 failing tests: `[360x640] burn-pile-tour:48:3` (`6 < 250` at `(181,301)`), `[1366x768] burn-pile-tour:48:3` (`0 < 250` at `(736,356)`), `[1366x768] burn-pile-tour:192:3` (`0.99m <= 1.0m`), `[1366x768] compost-pile-tour:47:3` (`0 < 10` at `(733,350)`). |
| **F2** | DONE | `76d791f` | Found `27.24 KB` `Plus Jakarta Sans` `.woff2` from `fonts.gstatic.com` pushed intro wire transfer to `165.49 KB`. Deferred Google Fonts stylesheet in `vite.config.js` + `font-family: inherit` in `landing.css`: `165.49 KB -> 138.28 KB` on both `360x640` & `1366x768` (`landing-visual` `T2(a-d...)` `2/2` passed). | None |
| **F3** | DONE | `c24f275` | `hub-flow` (`4/4`), `intro-flow` (`4/4`), `mode-choice` (`6/6`), `landing-visual` (`4/4`) = **`18/18` passed** on `360x640` & `1366x768` (`138.28 KB` intro transfer). | None |
