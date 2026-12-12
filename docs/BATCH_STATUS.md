# Batch 1 Part A Status

- **Base commit**: `ed98c8a`

| Module | Status | Real Commit | Evidence | NOT VERIFIED |
| :--- | :--- | :--- | :--- | :--- |
| **A0 (L2.1)** | DONE | `b0a407b` | `npm run lint` (`0` errors), `check:boundaries` (`116` files), `audit:translations` (`352/352`), `build` (`1117` modules). | See BROWSER PASS A below (`mode-choice.spec.js` blocked by A3 Hub routing change). |
| **A1 (M1)** | DONE | `5c22521` | `check:module -- content` (`17/17`), `audit:content` (`5` sources, `10` mistakes, `17` questions), `lint` (`0` errors), `check:boundaries` (`117` files), `build` (`1117` modules). | Source URLs empty (`"URL to be confirmed by the founder"`); native `te`/`hi` review pending. |
| **A2 (M2)** | DONE | `77ed42e` | `check:module -- finder` (`5/5`), `lint` (`0` errors), `check:boundaries` (`122` files), `audit:content`, `build` (`finder` `7.06 KB` gz in `665d3d0`, `< 60 KB`). | Native `te`/`hi` review pending. |
| **A3 (M5)** | **DONE** (unblocked in R13) | `dc9d40a` | Unblocked in Fix Round 13 ITEM 1 (`dc9d40a`, `profileStorage.js` `'homemaker'` support) and ITEM 2 (`c50aa17`, `hub-flow` `4/4` pass including Homemaker -> Hub -> Finder -> Results on `360x640` & `1366x768`). | See `docs/FIX_ROUND_STATUS.md` for ITEM 3 (`165.49 KB` wire vs `150 KB`) and ITEM 5 (`11/14` tour tests). |
| **BROWSER PASS A** | PARTIAL | `c50aa17` | Re-run in Fix Round 13 ITEM 2 on `360x640` & `1366x768`: `hub-flow` `4/4`, `intro-flow` `4/4`, `mode-choice` `6/6`, `landing-visual` `3/4` (`17/18` passed). Screenshots captured for Hub, Finder question, and Finder results. | 4 other Playwright viewports not run per rules; `landing-visual` `T2(i)` Desktop `165.49 KB > 150 KB`. |
