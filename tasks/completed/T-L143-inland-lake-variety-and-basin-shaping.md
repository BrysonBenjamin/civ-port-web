---
id: T-L143
domain: logic
title: Expand inland lake variety and basin shaping
status: done
priority: normal
depends_on: [T-L116, T-L126, T-L131]
blocks: [T-P030]
claimed_by: c394/civ-port-web@HEAD
completed_date: 2026-05-13
adr_impact: [ADR-001, ADR-005, ADR-007, ADR-008]
linked_debt: []
linked_adr: [ADR-001, ADR-005, ADR-007, ADR-008]
created: 2026-05-13
updated: 2026-05-13
---

# T-L143: Inland Lake Variety and Basin Shaping

Expanded inland-lake controls so the basin pass can vary lake density and
occasionally grow multi-tile lake shapes while staying deterministic and fully
integrated with the river graph.

## Result

- Added shared `inlandLakeDensity` and `inlandLakeVariation` settings
- Let selected inland basins expand into nearby low flatland tiles for more
  varied lake shapes and sizes
- Added regression coverage around lake variety while keeping hydrology tests
  green

## Verification

- `pnpm --filter @civ/logic typecheck`
- `pnpm --filter @civ/portal typecheck`
- `pnpm --filter @civ/engine typecheck`
- `pnpm --filter @civ/logic exec vitest run tests/worldgenRecipe.test.ts tests/terrainValidation.test.ts tests/riverGeneration.test.ts tests/worldgenGoldenFixtures.test.ts`
