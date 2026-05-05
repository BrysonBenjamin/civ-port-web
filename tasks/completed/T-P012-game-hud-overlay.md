---
id: T-P012
domain: portal
title: Game HUD overlay
status: done
priority: high
depends_on: []
blocks: []
claimed_by: codex/t-l012-t-l013-t-p012
completed_date: 2026-05-04
adr_impact: [ADR-003, ADR-004]
linked_debt: []
linked_adr: [ADR-003]
created: 2026-05-03
updated: 2026-05-04
---

# T-P012: Game HUD Overlay

Add a persistent HUD component that shows the current turn, active-player
yields, and selected-unit stats while reading exclusively from `useGameStore`.

## What to Do

1. Create `apps/portal/src/components/HUD.tsx`
2. Read all state from `useGameStore` with no direct imports from `@civ/logic`
3. Position the HUD above the engine viewport without blocking core map
   interaction
4. Update selected-unit details automatically as store state changes

## Acceptance Criteria

- HUD renders on top of the canvas cleanly
- Displays current turn plus gold, science, culture, and faith for the active
  player
- Displays selected-unit name, HP, and moves remaining when a unit is selected
- Updates on every relevant `dispatch()`-driven store change
