# src/modules/finder

- **Purpose**: Role-aware mistake finder ("Find my mistakes" questionnaire + ranked findings UI).
- **Owner Prompt**: M2 (finder UI).
- **Public API Rules**: Export public entrypoints ONLY through `index.js` (lazy-loaded by `src/app`). May import `src/core` and `src/content`. Never import another module, `src/game3d`, `src/components`, `three`, or `@react-three/*`. Budget: < 60 KB gzipped.
