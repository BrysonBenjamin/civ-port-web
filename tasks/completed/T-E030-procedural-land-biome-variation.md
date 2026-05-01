---
id: T-E030
domain: engine
title: Add procedural variation for plains, grassland, desert, and marsh terrain
status: done
priority: normal
depends_on: [T-E028]
blocks: []
claimed_by: d928
completed_date: 2026-04-30
adr_impact: [ADR-005, ADR-006, ADR-007]
linked_debt: []
linked_adr: [ADR-005, ADR-006, ADR-007]
created: 2026-04-29
updated: 2026-04-30
---

# T-E030: Procedural Land Biome Variation

Layered world-space biome breakup into the shared terrain material graph so the
main land biomes no longer read as flat palette fills.

## Result

- Added shared world-space macro/detail noise sampling in `TileGrid.tsx` based
  on `positionWorld`, so procedural breakup crosses hex boundaries cleanly
- Applied plains and grassland variation with mixed dirt and vegetation breakup
  instead of flat uniform fills
- Added desert dune shading with larger-scale noisy sand variation
- Added a marsh-specific override keyed off `featureType = 4` that darkens the
  base terrain, shifts it toward wet brown-green tones, and lowers roughness to
  imply slick mud
- Kept the biome logic inside the same live TSL graph used by both the splat
  path and the palette fallback path

## Acceptance Criteria Met

- Plains, grassland, and desert now show visible world-space variation
- Marsh tiles receive a distinct darker and wetter material treatment
- The procedural patterns do not reset per hex
- The single-tile biome inspector can isolate all target biomes for tuning
