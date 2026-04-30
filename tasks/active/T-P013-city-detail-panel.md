---
id: T-P013
domain: portal
title: City detail panel
status: todo
priority: normal
depends_on: []
blocks: []
claimed_by: null
linked_debt: []
linked_adr: [ADR-004]
created: 2026-04-30
updated: 2026-04-30
---

# T-P013: City Detail Panel

On city tile click, show a slide-out panel with city name, population, current production item + turns remaining, yield breakdown.

## What to Do

1. Detect city-tile click in the portal (via `HEX_CLICKED` IPC or existing store selection logic)
2. Create `apps/portal/src/components/CityPanel.tsx` as a slide-out side panel
3. Read city data from `useGameStore.getState().gameState` — no duplicate state
4. Animate open/close (CSS transition sufficient)

## Acceptance Criteria

- Panel opens on city tile click and closes on dismiss or non-city click
- Shows city name, population, current production item + estimated turns remaining
- Shows yield breakdown (food, production, gold, science, culture, faith)
- No duplicate state — reads directly from `useGameStore.getState().gameState`
