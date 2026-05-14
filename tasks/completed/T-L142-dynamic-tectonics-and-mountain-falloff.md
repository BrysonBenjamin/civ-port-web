---
id: T-L142
domain: logic
title: Add dynamic tectonics and mountain falloff controls
status: done
priority: high
depends_on: [T-L117, T-L129, T-L130, T-L131]
blocks: [T-P030]
claimed_by: c394/civ-port-web@HEAD
completed_date: 2026-05-13
adr_impact: [ADR-001, ADR-005, ADR-007]
linked_debt: []
linked_adr: [ADR-001, ADR-005, ADR-007]
created: 2026-05-13
updated: 2026-05-13
---

# T-L142: Dynamic Tectonics and Mountain Falloff Controls

Refactored tectonic sampling so plate counts scale with map area and mountain
uplift can be shaped with an explicit falloff control instead of a single
fixed relief profile.

## Result

- Added shared `tectonicPlateDensity` and `mountainUpliftFalloff` settings
- Replaced the static continents plate count with an area-scaled plate target
  that preserves the old anchor-driven continental character on standard maps
- Tuned uplift and small-map river gating so mountain and hill inputs remain
  useful to hydrology

## Verification

- `pnpm --filter @civ/logic typecheck`
- `pnpm --filter @civ/portal typecheck`
- `pnpm --filter @civ/engine typecheck`
- `pnpm --filter @civ/logic exec vitest run tests/worldgenRecipe.test.ts tests/terrainValidation.test.ts tests/riverGeneration.test.ts tests/worldgenGoldenFixtures.test.ts`
