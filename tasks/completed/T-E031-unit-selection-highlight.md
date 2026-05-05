---
id: T-E031
domain: engine
title: Unit selection highlight
status: done
priority: normal
depends_on: [T-E019]
blocks: []
claimed_by: a975
completed_date: 2026-05-05
adr_impact: [ADR-003, ADR-006, ADR-007]
linked_debt: []
linked_adr: [ADR-006]
created: 2026-05-03
updated: 2026-05-05
---

# T-E031: Unit Selection Highlight

When a unit is selected, render a highlight ring under the unit mesh using a
TSL node material.

## What to Do

1. Extend `UnitManager.tsx` or add a sibling component for the highlight ring
2. Listen for `HEX_CLICKED` or a dedicated selection IPC signal to determine
   the selected unit
3. Position a ring mesh under the selected unit in world space
4. Use a TSL node material for the ring with no GLSL strings

## Acceptance Criteria

- Highlight ring appears under the selected unit and disappears on deselection
- The ring tracks unit world-position updates correctly
- The implementation stays fully inside the engine's TSL material model

## Result

- Added a TSL-backed torus highlight ring in `UnitManager.tsx` that follows the
  selected unit's interpolated world position
- Wired engine-side unit selection to hex clicks and to external focus messages
  so the highlight stays in sync in both sandbox and production
