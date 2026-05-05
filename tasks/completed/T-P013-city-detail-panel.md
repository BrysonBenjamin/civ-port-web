---
id: T-P013
domain: portal
title: City detail panel
status: done
priority: normal
depends_on: []
blocks: []
claimed_by: codex/t-l012-t-l013-t-p012
completed_date: 2026-05-04
adr_impact: [ADR-004]
linked_debt: []
linked_adr: [ADR-004]
created: 2026-05-03
updated: 2026-05-04
---

# T-P013: City Detail Panel

Show a slide-out city panel on city-tile click with population, production, and
yield details sourced directly from the active game store.

## What to Do

1. Detect city selection from the existing portal-side game state
2. Build a slide-out panel that shows city name, population, current production
   item, turns remaining, and yield breakdown
3. Read directly from `useGameStore.getState().gameState` or equivalent store
   selectors instead of duplicating city state locally

## Acceptance Criteria

- Panel opens and closes cleanly on city selection changes
- Displays name, population, production, and yield details
- Avoids duplicate state or logic outside the main portal store
