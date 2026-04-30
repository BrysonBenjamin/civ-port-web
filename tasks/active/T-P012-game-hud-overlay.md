---
id: T-P012
domain: portal
title: Game HUD overlay
status: todo
priority: high
depends_on: []
blocks: []
claimed_by: null
linked_debt: [D-003]
linked_adr: [ADR-003]
created: 2026-04-30
updated: 2026-04-30
---

# T-P012: Game HUD Overlay

Add a persistent HUD component (`src/components/HUD.tsx`) showing: current turn, active player's gold/science/culture/faith yields, selected unit stats (name, HP, moves remaining).

## What to Do

1. Create `apps/portal/src/components/HUD.tsx`
2. Read all state exclusively from `useGameStore` — no direct imports from `@civ/logic`
3. Position HUD absolutely over the canvas (e.g. top bar + bottom-left unit panel)
4. Re-render automatically on every `dispatch()` call via Zustand subscription

## Acceptance Criteria

- HUD renders on top of canvas without blocking interaction
- Displays: current turn, gold/science/culture/faith yields for active player
- Displays selected unit name, HP, moves remaining when a unit is selected
- Updates on every `dispatch()` call
