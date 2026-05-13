---
id: T-L135
domain: logic
title: Add recipe-based worldgen regression coverage
status: done
priority: normal
depends_on: [T-L131, T-L132]
blocks: []
claimed_by: codex/t-l129-t-l135-worldgen-recipes
completed_date: 2026-05-12
linked_debt: []
linked_adr: [ADR-001]
created: 2026-05-12
updated: 2026-05-12
---

# T-L135: Add Recipe-Based Worldgen Regression Coverage

## Result

- Added `packages/logic/tests/worldgenRecipe.test.ts` to cover built-in-equivalent recipes, custom capture recipes, and malformed payloads
- Verified that recipe-driven generation stays deterministic and matches the existing settings-based snapshot output
- Covered structured validation failures so normalization, compilation, and execution drift can be isolated quickly

## Verification

- `pnpm --filter @civ/logic typecheck`
- `pnpm exec vitest run tests/worldgenRecipe.test.ts tests/worldgenInternalSplit.test.ts tests/worldgenGoldenFixtures.test.ts tests/riverGeneration.test.ts tests/worldgenBenchmarks.test.ts tests/terrainValidation.test.ts`
- `pnpm --filter @civ/portal typecheck`
- `pnpm --filter @civ/engine typecheck`
- `git diff --check`
