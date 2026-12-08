# src/modules/minisim

- **Purpose**: Lightweight 2D/SVG/Canvas declarative mini-simulation player driven by `MiniSimSpec` JSONs.
- **Owner Prompt**: M4 (mini-sim runtime).
- **Public API Rules**: Export public entrypoints ONLY through `index.js` (lazy-loaded by `src/app`). May import `src/core` and `src/content`. Never import another module, `src/game3d`, `src/components`, `three`, or `@react-three/*`. Budget: < 80 KB gzipped.
