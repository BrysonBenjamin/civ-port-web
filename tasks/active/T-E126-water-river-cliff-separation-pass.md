---
id: T-E126
domain: engine
title: Improve water, shoreline, river, and cliff separation across supported packs
status: todo
task_type: coverage
priority: high
parent_epic: T-E121
delivery_wave: wave-2
depends_on: [T-E125]
blocks: []
claimed_by: null
verification_surface: sandbox water and relief fixtures plus coastal and cliff-heavy /play review seeds
linked_debt: []
linked_adr: [ADR-005, ADR-006, ADR-007]
created: 2026-05-20
updated: 2026-05-20
---

# T-E126: Water, Shoreline, River, and Cliff Separation

Improve the visual separation between water systems and relief so coastlines,
river edges, lakes, and cliffs stay legible during play.

## Scope

- Refine coast, ocean, and lake differentiation for the required pack
- Improve river-edge readability against adjacent terrain and ownership colors
- Tighten cliff, shoreline, and elevation transitions so they remain legible at
  gameplay camera distances
- Check the same scenes in the reference packs to confirm parity rather than
  required-pack-only success

## Relevant Files

- `apps/engine/src/TileGrid.tsx`
- `apps/engine/src/CityBorderOverlay.tsx`
- `apps/engine/src/environments/sandbox/scenarios/terrain/`

## Acceptance Criteria

- Coast, lake, ocean, river, and cliff states are visually distinct in
  `lowPolyFacets` without debug tools
- Reference packs still read clearly on the same fixture routes
- The review closes against the pass/fail matrix defined by `T-E125`

