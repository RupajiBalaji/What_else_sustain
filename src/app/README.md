# src/app

- **Purpose**: Application shell, routing, hub/entry flow, and cross-module wiring.
- **Owner Prompt**: M8 (app wiring & legacy cutover).
- **Public API Rules**: May import modules ONLY through each module's `index.js` (lazy-loaded). May import `src/core` and `src/content`. Never deep-import module internals.
