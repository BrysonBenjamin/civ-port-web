---
id: T-E029
domain: engine
title: Add animated water and shoreline treatment to the TSL terrain pipeline
status: done
priority: high
depends_on: [T-E028]
blocks: []
claimed_by: d928
completed_date: 2026-04-30
adr_impact: [ADR-005, ADR-006]
linked_debt: []
linked_adr: [ADR-005, ADR-006]
created: 2026-04-29
updated: 2026-04-30
---

# T-E029: TSL Water & Shorelines

Added time-driven ocean shading to the live terrain material graph so water no
longer reads as a flat static fill and remains isolated from land-biome logic.

## Result

- Rebuilt the water path inside `TileGrid.tsx` around local TSL time-based
  noise rather than a CPU-updated animation uniform
- Used the shipped `time` node from this repo's `three@0.184.0` install as the
  closest supported replacement for the external brief's `timerLocal`
- Scoped the animated treatment strictly to `terrainType = 5` (`ocean`) so
  plains, grassland, desert, tundra, and snow never inherit ripple behavior
- Added animated base-color breakup plus water-specific roughness and
  metalness shaping for stronger specular response
- Kept fogged water visually static by separating the animated visible-water
  branch from the fog reference color and fog-state material response
- Left first-class `coast` encoding out of this change so the shared buffer
  contract remains unchanged

## Acceptance Criteria Met

- Ocean tiles now animate through the existing TSL material pipeline
- Water-specific roughness and metalness stay isolated from land tiles
- The single-tile biome inspector can be used to tune the water path directly
- No new terrain IDs or buffer-width changes were introduced for shoreline work
