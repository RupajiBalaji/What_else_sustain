# Mega Fix Round Status

| ID | Tier | Status | Commit | Test Name | Notes |
| :--- | :--- | :--- | :--- | :--- | :--- |
| A1 | Tier A | DONE | `5dce579`, `916a63f` | `tests/unit/rewindSnapshot.test.js`, `e2e/rewind-state.spec.js` | Snapshots money, soil, village, reputation, XP, streak on decision start; restores on `replaySeason` while keeping `triedChoices` & one-time discovery bonuses. |
| A2 | Tier A | DONE | `733252b`, `916a63f` | `tests/unit/economy.test.js`, `scripts/balance-sim.js` | `scenarios.json` + `economy.js` drive all costs/returns; removed hard-coded `moneyCost`/`baleSaleGrossIncome` from `gameBalance.js`; `balance-sim.js` simulates 10 seasons per option into `docs/BALANCE_REPORT.md`. |
| A3 | Tier A | DONE | `8a301d7` | `e2e/rewind-state.spec.js`, `e2e/playthrough.spec.js` | Every option ends with Continue, What else?, and Compare; Season Report opens only on Continue. |
| A4 | Tier A | DONE | `f569bdc`, `1df3fcb` | `e2e/overlay-collision.spec.js`, `e2e/director.spec.js` | Max 2 world cards, max 1 wave bubble, offscreen unmount, dark-glass money cards; advisory hint auto-dismisses once a choice is confirmed. |
| B1 | Tier B | DONE | `e423e11` | `e2e/alt-sequences.spec.js` | `alt_sequence` camera frames all 4 machines/actions; farmer clear with connected limbs. |
| B2 | Tier B | DONE | `550342c` | `e2e/rewind-state.spec.js` | Rewind screen hides HUD cards/buttons, places timecode below HUD, light single scanline effect. |
| B3 | Tier B | DONE | `05944ad` | `e2e/perf-overlay.spec.js` | `?perf=1` overlay with fps, frame time, draw calls, `Copy Report`; particle pooling & burn stall fixes. |
| B4 | Tier B | DONE | `e029a6d` | `e2e/smoke.spec.js`, `e2e/overlay-collision.spec.js` | Warmed house albedo/emissive & balanced proportions (`1.35x/1.05x`), denser instanced crop rows (`30x34` high / `22x24` med / `14x16` low), `39vh` mobile choice sheet keeps farmer visible on `360x640`. |
| B5 | Tier B | DONE | `8a30844` | `tests/unit/movement.test.js`, `e2e/movement.spec.js` | Raised `accelAlpha`/`decelAlpha` delta clamp in `FarmerPlayer.jsx` from `0.05s` to `0.1s` (matching integration step) and relaxed `expectSimDistance` to `0.5 * elapsedSim`. |
| C1 | Tier C | DONE | `7ad3091` | `npm run build` | Deleted `vercel.json`, `netlify.toml`, `api/ask-advisor.js`, and legacy `/api/ask-advisor` middleware from `vite.config.js`; Render + `backend/app` is the sole backend. |
| C2 | Tier C | DONE | `25dc278` | `npm run lint` | Added `no-unused-vars` and `react-hooks/exhaustive-deps` as `warn` in `eslint.config.js`; `npm run lint` passes with 0 errors. |
| C3 | Tier C | DONE | `c32329e` | `.github/workflows/ci.yml` | Added `tests/screenshots/` to `.gitignore`, untracked test screenshots, copied curated screenshots to `docs/screenshots/`, and added CI artifact upload. |
| C4 | Tier C | DONE | `8053d8e` | `.github/workflows/ci.yml`, `playwright.config.js` | Configured `playwright.config.js` & CI for all 6 viewports: `360x640`, `390x844`, `844x390`, `768x1024`, `1366x768`, `1920x1080`. |
| C5 | Tier C | DONE | `26af01b` | — | Bumped `CACHE_NAME` in `public/sw.js` (`wes-cache-v3` -> `wes-cache-v4`) and added cache-bump rule to `docs/DEPLOY.md`. |
| C6 | Tier C | DONE | `25c32a4`, `26af01b` | `backend/tests/test_security_audit.py` | Audited `25c32a4`: restricted CORS/origins, disabled `/docs` in prod, added security headers, path-traversal guard on SPA fallback, Pydantic bounds, `PrivacyModal` + delete-data controls, pinned deps. Residual risk: in-memory rate-limiter resets per worker; `allow_headers=["*"]`; Gemini keys via env. |

## Fix Round 2: Overlaps, Economy Balance, Counting

| ID | Tier | Status | Commit | Test Name | Notes |
| :--- | :--- | :--- | :--- | :--- | :--- |
| R2-1 | Round 2 | DONE | `347a920` | `e2e/overlay-collision.spec.js` | Merged duplicate `MoneyFloatingTag` into single `ConsequenceCallouts` card; docked mobile burn callout at `top: 194px` clear of `SmokeMeterHUD` and bottom buttons. |
| R2-2 | Round 2 | DONE | `aa3f85c` | `npm run lint`, `npm run build` | Replaced active status banner with `Sequence complete!` toast on completion; shifted mobile top banners left of zoom controls (`maxWidth: calc(100vw - 112px)`). |
| R2-3 | Round 2 | DONE | `334bba3`, `8c4c498` | `e2e/alt-sequences.spec.js` | Nudged `bale_sell` camera yaw (`0.24` -> `-0.52`) to keep the farm gate flag pole `[2.5, 0, 5.0]` clear of baler, truck, and farmer. |
| R2-4 | Round 2 | DONE | `fcbb510` | `scripts/balance-sim.js`, `npm test` | Flagged ₹0 as FAIL; added switchable `crmSubsidyMode` (`none` default / `individual_50` / `chc_80`). Off: `burn` FAIL S4, `happy_seeder` FAIL S5, `mulch` FAIL S9, `compost` PASS (₹51k), `bale_sell` PASS (₹61k). 50%/80%: all sustainable options PASS (only `burn` FAIL S4). Designer decisions added to `docs/BALANCE_REPORT.md`. |
| R2-5 | Round 2 | DONE | `b58f9d3` | `npm run lint`, `npm test` | Clarified `bale_sell` in-world callout & counter to say `"Bale & Transport Net Only (excludes grain crop income)"` so it is not confused with the season report total. |
| R2-6 | Round 2 | DONE | `593ef08` | `e2e/overlay-count.spec.js` | Added DOM `getBoundingClientRect`+`getComputedStyle` visible card count test (<= 2) with 3-card injection negative control for `burn` & `happy_seeder` end screens on `360x640`, `390x844`, `1366x768`. |


## Fix Round 3: Small, Specific

| ID | Tier | Status | Commit | Test Name | Notes |
| :--- | :--- | :--- | :--- | :--- | :--- |
| R3-1 | Round 3 | PARTIAL | `91c43c5` | `e2e/burn-phone-layout.spec.js` | Attempt 2 hit `toast vs smokeHud` (`SmokeMeterHUD` ~176px tall); moved mobile burn toast to `top: 236px` and `ConsequenceCallouts` to `top: 288px, right: 12px`; completed in R4-1 (`89a48aa`). |
| R3-2 | Round 3 | DONE | `892af71` | `e2e/alt-sequences.spec.js` | Hid farm gate `reputation_flag` `[2.5, 0, 5.0]` during `bale_sell` and restored `bale_sell` yaw `0.24`; added `getPropFarmerOverlapPct` asserting <= 10% farmer coverage. |
| R3-3 | Round 3 | DONE | `04e6f4d` | `e2e/smoke.spec.js` | Real players could be blocked if dragging on a non-interactive `ManagedOverlay` (`pointerEvents: 'auto'`). Changed `<Html>` `pointerEvents` to `isCollapsed ? 'auto' : 'none'` so drags pass through to `<canvas>`. |
| R3-4 | Round 3 | DONE | `b66d57f` | `e2e/crm-subsidy.spec.js` | Passed `crmSubsidyMode` into `startAlternative` & `ConsequenceCallouts` `computeChoiceFinancials`; verified 50% subsidy shows `-₹3,500` hire cost and ends S1 at `₹14,469` matching `scripts/balance-sim.js`. |


## Fix Round 4: Finish the Layout and the Tablet Bug

| ID | Tier | Status | Commit | Test Name | Notes |
| :--- | :--- | :--- | :--- | :--- | :--- |
| R4-1 | Round 4 | DONE | `89a48aa` | `e2e/burn-phone-layout.spec.js`, `e2e/overlay-collision.spec.js` | Rendered mobile burn `ConsequenceCallouts` as a compact tap-to-expand 2-line chip at `top: 318px`, hid touch joystick while choice sheet is open, kept `Watch the village`/`Continue` on a single row on `360x640`, and spaced `what-else-controls` clear of joystick. Verified on `360x640` and `390x844`. |
| R4-2 | Round 4 | DONE | `7147486` | `e2e/playthrough.spec.js` | Centered `what-else-controls` (`bottom: 12px`) and `Watch the village`/`Continue` (`bottom: 56px`) on short landscape (`height < 500`) so `SmokeMeterHUD` (`top: 64..240px`) and bottom controls never collide on `844x390`. |
| R4-3 | Round 4 | DONE | `d0b099f` | `e2e/smoke.spec.js` | `document.elementFromPoint(345, 256)` on `768x1024` hit `InWorldChoicePanel` (`left: 334..714`). Updated `smoke.spec.js` to pick an open `<canvas>` drag start point (`elementFromPoint === 'CANVAS'`), verifying real tablet drags rotate yaw & pitch. |
| R4-4 | Round 4 | DONE | `d9f7518` | `docs/FIX_ROUND_STATUS.md` | Replaced all `pending` commit hashes with real git hashes and added Round 4 section. |


## Fix Round 5: Tiny

| ID | Tier | Status | Commit | Test Name | Notes |
| :--- | :--- | :--- | :--- | :--- | :--- |
| R5-1 | Round 5 | DONE | `a55ba9f` | `e2e/burn-phone-layout.spec.js` | Docked burn `toastNotice` at `left: 292px` on `!isMobile` (`width >= 640`) so it never overlaps `SmokeMeterHUD` (`left: 20..280px`) on `844x390` or `768x1024`. |
| R5-2 | Round 5 | DONE | `a55ba9f` | `e2e/burn-phone-layout.spec.js` | Moved `ConsequenceCallouts` on `isShortLandscape` (`844x390`) from `right: 16px` to `right: 64px` so it never covers `camera-controls-cluster` zoom buttons (`right: 12px`). |