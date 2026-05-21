---
id: T-P015
domain: portal
title: Minimap component
status: in-progress
priority: low
depends_on: []
blocks: []
claimed_by: claude/plan-epic-architecture-6rKAs
linked_debt: []
linked_adr: []
created: 2026-05-03
updated: 2026-05-03
---

# T-P015: Minimap Component

Render a lightweight top-down minimap in the portal using `<canvas>` instead of
Three.js.

## What to Do

1. Build a fixed-size minimap canvas that colors tiles by terrain type
2. Keep the minimap in sync with map changes from `useGameStore`
3. Translate minimap clicks into engine camera movement via IPC

## Acceptance Criteria

- Renders at a stable small footprint such as 200x120px
- Reflects live terrain layout from the store
- Clicking the minimap pans or focuses the engine camera through the IPC layer
