---
id: T-L131
domain: logic
title: Compile normalized recipes into the internal pass list
status: done
priority: normal
depends_on: [T-L123, T-L129, T-L130]
blocks: [T-L132, T-L135, T-P017, T-P019, T-P020, T-P021, T-P024, T-P025]
claimed_by: codex/t-l129-t-l135-worldgen-recipes
completed_date: 2026-05-12
linked_debt: []
linked_adr: [ADR-001]
created: 2026-05-12
updated: 2026-05-12
---

# T-L131: Compile Normalized Recipes Into The Internal Pass List

## Result

- Added `compileWorldgenRecipe()` to turn normalized recipes into a deterministic internal plan
- Preserved the canonical pass order for preset, settings, and capture stages
- Kept built-in presets and recipe-driven generation on the same execution engine

## Verification

- `pnpm --filter @civ/logic typecheck`
- `pnpm exec vitest run tests/worldgenRecipe.test.ts tests/worldgenInternalSplit.test.ts tests/worldgenGoldenFixtures.test.ts tests/riverGeneration.test.ts tests/worldgenBenchmarks.test.ts tests/terrainValidation.test.ts`
- `pnpm --filter @civ/portal typecheck`
- `pnpm --filter @civ/engine typecheck`
- `git diff --check`
