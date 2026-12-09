# What Else Sustain — Architecture

## 1. Purpose

**What Else Sustain** helps **farmers**, **students**, **homemakers**, and **citizens** recognize everyday sustainability mistakes ("Make the mistake. Understand it. Choose what else.") across five daily-life areas:

- `kitchen` — cooking fuel, food waste, appliances
- `plastic` — single-use packaging, microplastics, storage
- `water_power` — household water, standby loads, pump/irrigation habits
- `waste` — segregation, burning, composting, e-waste
- `farm` — crop residue burning, soil/water management, sustainable alternatives

## 2. Layers & Dependency Rule

Dependencies flow strictly downward:

```text
src/content  <--  src/core  <--  src/modules/*  <--  src/app
```

Enforced by `scripts/check_boundaries.mjs` (`npm run check:boundaries`):

1. `src/content` must NEVER import `src/core`, `src/modules`, or `src/app`.
2. `src/core` must NEVER import `src/modules`, `src/app`, `src/game3d`, `src/components`, `react`, `three`, or `@react-three/*`.
3. `src/modules/<name>` may import `src/core` and `src/content` only. Modules must NEVER import another module, `src/game3d`, or `src/components` (except `flagship3d` wrapping 3D assets in M5).
4. Cross-module wiring happens ONLY in `src/app`, and `src/app` / external callers may import a module ONLY through its `index.js` barrel (never deep-importing module internals).
5. `finder` and `minisim` must NEVER import `three` or `@react-three/*`.

## 3. User Journey

1. **Intro** (`/`) — lightweight static landing; zero 3D libraries loaded upfront.
2. **Who are you** — role selection (`farmer`, `student`, `homemaker`, `citizen`) with age-safe defaults.
3. **Hub** — role-tailored entry points (`recommendedArea` ordering, quick links to Finder, 3D Flagship, Insights).
4. **Find my mistakes** (`finder`) — short multi-choice questionnaire filtered by role.
5. **Results** — deterministic ranked `Finding[]` (`likely` / `possible` with `becauseQuestionIds`, no arbitrary severity scores).
6. **See it happen** — launches the mistake's simulation tier (`3d`, `mini`, or `card`).
7. **Rewind / Compare** — try an alternative (`effort`, `cost`, `note`) and compare outcomes without snowballing state.
8. **Quiz & Rewards** (`insights`) — 5-question reflection, badges, and anonymous learning summary.

## 4. Three Simulation Tiers

| Tier | `simulation.tier` | Runtime | When Used |
| :--- | :--- | :--- | :--- |
| **Flagship 3D** | `'3d'` | `src/modules/flagship3d` (lazy-loaded) | Spatial/environmental mistakes (e.g., crop residue burning, farm village smoke). |
| **Mini-Sim** | `'mini'` | `src/modules/minisim` (declarative `MiniSimSpec` 2D/SVG/Canvas) | Cause-and-effect household/daily mistakes with timed steps & meter deltas. |
| **Insight Card** | `'card'` | `src/modules/insights` / `finder` | Straightforward behavioral swaps where a concise sourced comparison card suffices. |

## 5. Honesty Rules

1. **Every number needs a basis**: A `Figure` is `null` (UI shows no number) or `{ value | range: [min, max], unit, basis: 'sourced' | 'game_estimate', sourceId? }`.
2. **Sourced figures**: `basis: 'sourced'` REQUIRES a `sourceId` present in `src/content/sources.json`.
3. **Game estimates**: `basis: 'game_estimate'` MUST be rendered with an explicit `"game estimate"` label in the UI.
4. **No invented statistics**: Never fabricate numbers, citations, or percentages.
5. **Deterministic ranking without magic scores**: `rankFindings` orders by `likely` count, `possible` count, `editorialPriority`, and `id` — never an opaque severity number.
6. **Honest translations**: Every localized `{ en, te, hi }` object requires key parity; `te`/`hi` may temporarily hold English text only when explicitly marked `needs_review: true` (never silently).

## 6. Module List & Write Scopes

| Prompt | Module / Scope | Write Scope |
| :--- | :--- | :--- |
| **M0** | Foundation & Guardrails | `docs/`, `scripts/`, `src/core/`, `src/content/_schema/`, empty module skeletons, `package.json` scripts, `tests/unit/{core,content}/` |
| **M1** | Content Authoring | `src/content/{sources.json,mistakes,questions,sims}/` |
| **M2** | Mistake Finder | `src/modules/finder/`, `tests/unit/finder/` |
| **M3** | Hub & Role Entry | `src/app/` (hub & role flow), `tests/unit/app/` |
| **M4** | Mini-Sim Player | `src/modules/minisim/`, `tests/unit/minisim/` |
| **M5** | Flagship 3D Wrapper | `src/modules/flagship3d/`, `tests/unit/flagship3d/` |
| **M6** | Insights, Quiz & Rewards | `src/modules/insights/`, `tests/unit/insights/` |
| **M7** | Accessibility, i18n & Perf | Cross-cutting verification & fixes within declared scope |
| **M8** | App Wiring & Cutover | `src/app/`, routing cutover, legacy cleanup |

## 7. Performance Budgets

- `src/modules/finder`: **< 60 KB gzipped**; must NOT import `three` or `@react-three/*`.
- `src/modules/minisim`: **< 80 KB gzipped**; must NOT import `three` or `@react-three/*`.
- **Lazy-load every module**: `src/app` dynamically imports each module via `index.js` so initial page paint stays fast and 3D assets never load on `/`.

## 8. Accessibility & i18n Rules

- **i18n**: 100% key parity across `en`, `te` (Telugu), and `hi` (Hindi); audited by `npm run audit:content` and `npm run audit:translations`.
- **Keyboard**: All interactive controls operable via keyboard (`Tab`, `Enter`, `Space`, `Escape`).
- **Focus**: Visible focus indicators on all focusable elements.
- **Touch targets**: Minimum **44 × 44 px** hit area for buttons and options on mobile/touch viewports.

## 9. Privacy

- **Zero personal identifiers (PII)**: No names, emails, phone numbers, exact locations, or account credentials are collected or transmitted.
- Role selection and progress are stored locally or sent as anonymous aggregate telemetry only.

## 10. Architectural Decisions (ADRs)

### ADR-001: Plain-JS Schema Validators Instead of JSON-Schema Runtime Libraries
- **Context**: Need strict validation for `Source`, `Figure`, `Mistake`, `Question`, and `MiniSimSpec` in both Node audit scripts and unit tests without bloating bundle size.
- **Decision**: Implement zero-dependency plain-JS validators in `src/content/_schema/*.js` returning `{ ok, errors }`.
- **Consequence**: Zero added npm dependencies, readable error messages, and instant execution in `node --test`.

### ADR-002: Single-File Barrel Imports (`index.js`) Between App and Modules
- **Context**: Preventing tight coupling and accidental eager bundling of 3D or module internals.
- **Decision**: Require all cross-module access to go through `src/app` importing `src/modules/<name>/index.js`.
- **Consequence**: `scripts/check_boundaries.mjs` can statically guarantee clean lazy-loading boundaries.

### ADR-003: Mandatory `Figure` Basis (`sourced` vs `game_estimate` vs `null`)
- **Context**: Sustainability education loses credibility if illustrative game numbers are mistaken for peer-reviewed data.
- **Decision**: Disallow bare numbers in content; require every numeric figure to declare `basis: 'sourced'` (with verified `sourceId`) or `basis: 'game_estimate'`.
- **Consequence**: `npm run audit:content` fails builds if an unsourced number slips into content JSON.

### ADR-004: Deterministic Editorial Ranking Without Severity Scores
- **Context**: Converting qualitative lifestyle answers into a fake "0–100 danger score" misleads users.
- **Decision**: Rank findings strictly by `'likely'` flag count, `'possible'` flag count, `editorialPriority`, and `id`.
- **Consequence**: Predictable, explainable results (`becauseQuestionIds`) with zero arbitrary scoring math.

### ADR-005: Three-Tier Simulation Strategy (`3d`, `mini`, `card`)
- **Context**: Building bespoke 3D scenes for every everyday mistake is slow and heavy for low-end mobile devices.
- **Decision**: Reserve 3D for flagship spatial scenarios (`flagship3d`), use declarative 2D specs for interactive cause/effect (`minisim`), and sourced cards where visuals add no extra insight (`card`).
- **Consequence**: Fast bundle delivery (< 60 KB finder, < 80 KB minisim) while preserving high-impact 3D where it matters.

### ADR-006: Untouched Legacy Isolation Until M5/M8
- **Context**: Existing `src/game3d` and `src/components` power the live verified product.
- **Decision**: Keep `src/game3d/` and `src/components/` frozen and untouched during M0–M4; integrate only at M5 (`flagship3d`) and M8 (`app` cutover).
- **Consequence**: Zero regression risk to the existing farm experience while building the modular foundation.

### ADR-007: Per-Question Strongest-Flag Cap & Prose-Number Guard
- **Context**: Multi-select questions could artificially inflate a mistake's rank if multiple selected options flag the same mistake, and prose strings could bypass `Figure` honesty checks by embedding raw numbers.
- **Decision**: `rankFindings` counts each mistake at most once per question (`'likely'` beats `'possible'`), and `audit_content.mjs` rejects digits/currency/percent tokens in localized prose outside `{{fig}}` placeholders and a reviewed non-stale `prose-number-allowlist.json`.
- **Consequence**: Multi-select questions cannot double-count a single mistake, and every user-facing statistic must be backed by a `Figure` contract.

## 11. Legacy Isolation

`src/game3d/` and `src/components/` (legacy Lite mode and current 3D game) remain **untouched** until **M5** (wrapping the 3D scene in `src/modules/flagship3d`) and **M8** (app-level routing cutover in `src/app`). All existing tests and gameplay continue to run unchanged.

## 12. Content Catalog (`src/content/`)

- **Public API (`src/content/index.js`)**: Exports `getMistakes()`, `getMistake(id)`, `getQuestions()`, `getSources()`, `getSource(id)`, `getSim(ref)`, and `formatFigureDisplay(figure, label)` without React or `core` imports.
- **Sources (`src/content/sources.json`)**: Contains only verified/documented references from `SOURCES.md` and `scenarios.json`; missing URLs stay `""` with `"URL to be confirmed by the founder"`.
- **Mistakes & Questions**: Stored as structured JSON under `mistakes/` and `questions/`, audited by `scripts/audit_content.mjs` (enforcing `\p{Nd}` and number-word prose guards, `{{fig}}` parity across `en`/`te`/`hi`, and `reviewedBy`/`reviewedAt` for `"reviewed"` items).
