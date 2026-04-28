# Portal Backlog (`apps/portal`)

> **Append-only.** Add `- [ ]` items below. Do NOT check off, delete, or reorder existing items.
> A routine runs daily at 8:47am PDT and converts pending items into `tasks/active/` files.
>
> **Format:** `- [ ] [PRIORITY] **Title** — Description. Acceptance criteria if known. (`ADR-003`, `D-005`)`
>
> Priority tokens: `[URGENT]` `[HIGH]` `[NORMAL]` `[LOW]` (defaults to `[NORMAL]` if omitted)

---

## Game HUD & UI

- [ ] [HIGH] **Game HUD overlay** — Add a persistent HUD component (`src/components/HUD.tsx`) showing: current turn, active player's gold/science/culture/faith yields, selected unit stats (name, HP, moves remaining). Must read from `useGameStore` only — no direct logic imports. Acceptance: HUD renders on top of canvas; updates on every `dispatch()` call. (`ADR-003`, `D-003`)
- [ ] [NORMAL] **City detail panel** — On city tile click, show a slide-out panel with city name, population, current production item + turns remaining, yield breakdown. Acceptance: panel opens/closes cleanly; no duplicate state — reads directly from `useGameStore.getState().gameState`. (`ADR-004`)
- [ ] [NORMAL] **Unit action toolbar** — When a unit is selected (`useGameStore.selectedUnitId`), show contextual action buttons (Move, Attack, Found City, etc.) that dispatch commands. Acceptance: actions only render when valid for the unit type; dispatches correct `Command` variant. (`ADR-003`)

## Map & Rendering

- [ ] [LOW] **Minimap component** — Render a small top-down map of the hex grid using a `<canvas>` element (not Three.js). Tiles colored by terrain type. Acceptance: renders at fixed 200×120px; updates when map data changes; clicking pans the engine camera via IPC.

## Developer Experience

- [ ] [NORMAL] **Game state inspector panel** — Dev-only panel (toggled via `?debug` URL param) showing raw `GameState` as a collapsible JSON tree. Acceptance: visible only in development; does not affect production bundle size.
