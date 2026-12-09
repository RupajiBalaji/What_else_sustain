# Batch 1 Part A Status

- **Base commit**: `ed98c8a`

| Module | Status | Real Commit | Evidence | NOT VERIFIED |
| :--- | :--- | :--- | :--- | :--- |
| **A0 (L2.1)** | DONE | `b0a407b` | `npm run lint` (`0` errors), `check:boundaries` (`116` files), `audit:translations` (`352/352`), `build` (`1117` modules) | `e2e/mode-choice.spec.js` deferred to BROWSER PASS A |
| **A1 (M1)** | DONE | `5c22521` | `check:module -- content` (`17/17`), `audit:content` (`5` sources, `10` mistakes, `17` questions), `lint` (`0` errors), `check:boundaries` (`117` files), `build` (`1117` modules) | Source URLs empty (`"URL to be confirmed by the founder"`); native `te`/`hi` review pending |
| **A2 (M2)** | DONE | `77ed42e` | `check:module -- finder` (`5/5`), `lint` (`0` errors), `check:boundaries` (`122` files), `audit:content`, `build` (`1117` modules) | Gzipped chunk size measured once wired in A3; native `te`/`hi` review pending |
| **A3 (M5)** | DONE | `665d3d0` | `pytest backend/tests` (`32/32`), `lint` (`0` errors), `check:boundaries` (`123` files), `audit:content` (`10` mistakes), `audit:translations` (`365/365`), `build` (`finder` `7.06 KB` gz, `Hub` `2.30 KB` gz) | Browser specs run in BROWSER PASS A |
| **BROWSER PASS A** | IN PROGRESS | — | — | — |
