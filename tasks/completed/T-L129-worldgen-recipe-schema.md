---
id: T-L129
domain: logic
title: Define a versioned WorldgenRecipe schema
status: done
priority: high
depends_on: [T-L123]
blocks: [T-L130, T-L131, T-P017, T-P019, T-P021]
claimed_by: codex/t-l129-t-l135-worldgen-recipes
completed_date: 2026-05-12
linked_debt: []
linked_adr: [ADR-001, ADR-005]
created: 2026-05-12
updated: 2026-05-12
---

# T-L129: Define A Versioned `WorldgenRecipe` Schema

## Result

- Added a canonical versioned recipe contract to `packages/types/src/index.ts`
- Introduced stable preset ids and ordered pass ids for future portal and logic consumers
- Kept the schema JSON-safe so import/export and saved generators can share the same shape

## Verification

- `pnpm --filter @civ/logic typecheck`
- `pnpm exec vitest run tests/worldgenRecipe.test.ts tests/worldgenInternalSplit.test.ts tests/worldgenGoldenFixtures.test.ts tests/riverGeneration.test.ts tests/worldgenBenchmarks.test.ts tests/terrainValidation.test.ts`
- `pnpm --filter @civ/portal typecheck`
- `pnpm --filter @civ/engine typecheck`
- `git diff --check`
