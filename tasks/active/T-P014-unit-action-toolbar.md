---
id: T-P014
domain: portal
title: Unit action toolbar
status: todo
priority: normal
depends_on: []
blocks: []
claimed_by: null
linked_debt: []
linked_adr: [ADR-003]
created: 2026-04-30
updated: 2026-04-30
---

# T-P014: Unit Action Toolbar

When a unit is selected (`useGameStore.selectedUnitId`), show contextual action buttons (Move, Attack, Found City, etc.) that dispatch commands.

## What to Do

1. Create `apps/portal/src/components/UnitToolbar.tsx`
2. Read `selectedUnitId` from `useGameStore`; derive available actions from unit type
3. Each button dispatches the correct `Command` variant via `useGameStore.dispatch()`
4. Only render buttons valid for the selected unit type

## Acceptance Criteria

- Toolbar appears when a unit is selected, disappears when deselected
- Actions only render when valid for the unit type (e.g. Found City only for Settlers)
- Each button dispatches the correct `Command` variant
- No game logic inside the component — validity derived from store state only
