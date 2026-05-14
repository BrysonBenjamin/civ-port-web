---
id: T-L141
domain: logic
title: Add climate band control and rainforest tuning
status: done
priority: high
depends_on: [T-L129, T-L130, T-L131]
blocks: [T-P030]
claimed_by: c394/civ-port-web@HEAD
completed_date: 2026-05-13
adr_impact: [ADR-001, ADR-005, ADR-007]
linked_debt: []
linked_adr: [ADR-001, ADR-005, ADR-007]
created: 2026-05-13
updated: 2026-05-13
---

# T-L141: Climate Band Control and Rainforest Tuning

Added non-linear climate-band controls so the generator can fatten equatorial
heat belts, increase rainforest share in hot wet zones, and reduce forest
dominance without breaking authored-map analysis.

## Result

- Added shared `equatorThickness` and `rainforestDensity` settings
- Applied latitude shaping to generated and authored world climate sampling
- Rebalanced rainforest vs woods thresholds and added terrain-balance coverage

## Verification

- `pnpm --filter @civ/logic typecheck`
- `pnpm --filter @civ/portal typecheck`
- `pnpm --filter @civ/engine typecheck`
- `pnpm --filter @civ/logic exec vitest run tests/worldgenRecipe.test.ts tests/terrainValidation.test.ts tests/riverGeneration.test.ts tests/worldgenGoldenFixtures.test.ts`
