# src/core

- **Purpose**: Pure JavaScript domain logic (roles, finding ranking, shared utilities) with zero React or 3D dependencies.
- **Owner Prompt**: M0 (foundation); extended as needed by later prompts within scope.
- **Public API Rules**: May import `src/content` only. Must NEVER import `src/modules`, `src/app`, `src/game3d`, `src/components`, `react`, `three`, or `@react-three/*`.
