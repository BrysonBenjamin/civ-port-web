---
id: T-E034
domain: engine
title: Terrain transition blending
status: done
priority: low
depends_on: []
blocks: []
claimed_by: a975
completed_date: 2026-05-05
adr_impact: [ADR-005, ADR-006]
linked_debt: []
linked_adr: [ADR-005, ADR-006]
created: 2026-05-03
updated: 2026-05-05
---

# T-E034: Terrain Transition Blending

Soften hard terrain edges in `TileGrid.tsx` by blending between neighboring
terrain materials inside the TSL graph.

## What to Do

1. Sample neighboring terrain IDs from the shared tile buffer
2. Compute a blend weight for boundary regions
3. Use TSL `mix()` nodes to soften terrain transitions
4. Keep the implementation within the existing buffer contract with no new
   fields

## Acceptance Criteria

- Terrain boundaries read as visually smoother than hard palette seams
- No new buffer fields are required
- The implementation stays in TSL with no standalone GLSL material path

## Result

- Sampled neighboring terrain IDs directly from the existing packed tile buffer
  inside `TileGrid.tsx`
- Added edge-direction blend weights that mix toward neighbor surface colors at
  half strength, so both sides converge to the same softened boundary color
