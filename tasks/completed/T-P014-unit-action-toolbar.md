---
id: T-P014
domain: portal
title: Unit action toolbar
status: done
priority: normal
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

# T-P014: Unit Action Toolbar

Render contextual unit-action buttons whenever `useGameStore.selectedUnitId`
points at an actionable unit.

## What to Do

1. Build a toolbar component that only appears when a unit is selected
2. Show contextual actions such as Move, Attack, and Found City based on unit
   type and available commands
3. Dispatch the correct `Command` variants through the existing portal store
   bridge

## Acceptance Criteria

- Toolbar only renders when a unit is selected
- Available actions reflect the selected unit's valid command set
- Clicking an action dispatches the correct command through `useGameStore`
