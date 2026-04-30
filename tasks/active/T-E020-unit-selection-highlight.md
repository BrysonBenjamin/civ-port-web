---
id: T-E020
domain: engine
title: Unit selection highlight
status: todo
priority: normal
depends_on: [T-E019]
blocks: []
claimed_by: null
linked_debt: []
linked_adr: [ADR-006]
created: 2026-04-30
updated: 2026-04-30
---

# T-E020: Unit Selection Highlight

When a unit is selected (signaled via `HEX_CLICKED` or a new `SELECT_UNIT` IPC message), render a highlight ring under the unit mesh using a TSL node material.

## What to Do

1. Extend `UnitManager.tsx` (T-E019) or add a sibling component for the highlight ring
2. Listen for `HEX_CLICKED` / `SELECT_UNIT` IPC messages to determine selected unit
3. Position a ring mesh (torus or custom) under the selected unit in world space
4. Use a TSL `color()` + `opacity` node material for the ring — no GLSL

## Acceptance Criteria

- Highlight ring appears under selected unit and disappears on deselection
- No GLSL — TSL node material only
- Ring correctly tracks unit world position updates
