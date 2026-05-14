---
id: T-L140
domain: logic
title: Add recipe-driven landmass compositing and quadrant blending
status: done
priority: high
depends_on: [T-L124, T-L131]
blocks: [T-P030]
claimed_by: c394/civ-port-web@HEAD
completed_date: 2026-05-13
adr_impact: [ADR-001, ADR-005, ADR-007]
linked_debt: []
linked_adr: [ADR-001, ADR-005, ADR-007]
created: 2026-05-13
updated: 2026-05-13
---

# T-L140: Recipe-Driven Landmass Compositing and Quadrant Blending

Added deterministic compositing controls so a world can blend `pangaea` and
`continents` landmass samplers through directional or quadrant masks while
staying on the same recipe-driven execution path.

## Result

- Added shared `secondaryMapType`, `landmassBlendMode`, and
  `landmassBlendStrength` settings
- Blended primary and secondary landmass fields inside the existing worldgen
  sampler instead of forking a separate map-assembly path
- Covered the new recipe surface with normalization and regression tests

## Verification

- `pnpm --filter @civ/logic typecheck`
- `pnpm --filter @civ/portal typecheck`
- `pnpm --filter @civ/engine typecheck`
- `pnpm --filter @civ/logic exec vitest run tests/worldgenRecipe.test.ts tests/terrainValidation.test.ts tests/riverGeneration.test.ts tests/worldgenGoldenFixtures.test.ts`
