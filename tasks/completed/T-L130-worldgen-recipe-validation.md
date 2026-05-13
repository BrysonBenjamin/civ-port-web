---
id: T-L130
domain: logic
title: Implement WorldgenRecipe validation and normalization
status: done
priority: high
depends_on: [T-L129]
blocks: [T-L131, T-P020]
claimed_by: codex/t-l129-t-l135-worldgen-recipes
completed_date: 2026-05-12
linked_debt: []
linked_adr: [ADR-001]
created: 2026-05-12
updated: 2026-05-12
---

# T-L130: Implement `WorldgenRecipe` Validation And Normalization

## Result

- Added `normalizeWorldgenRecipe()` and `validateWorldgenRecipe()` in `packages/logic/src/worldgen/recipe.ts`
- Normalized raw JSON into a canonical recipe shape with resolved worldgen settings and canonical pass ordering
- Returned structured validation issues and a dedicated `WorldgenRecipeValidationError` for UI-friendly error handling

## Verification

- `pnpm --filter @civ/logic typecheck`
- `pnpm exec vitest run tests/worldgenRecipe.test.ts tests/worldgenInternalSplit.test.ts tests/worldgenGoldenFixtures.test.ts tests/riverGeneration.test.ts tests/worldgenBenchmarks.test.ts tests/terrainValidation.test.ts`
- `pnpm --filter @civ/portal typecheck`
- `pnpm --filter @civ/engine typecheck`
- `git diff --check`
