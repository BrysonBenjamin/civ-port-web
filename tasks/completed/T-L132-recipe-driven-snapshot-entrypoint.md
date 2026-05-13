---
id: T-L132
domain: logic
title: Expose a recipe-driven world snapshot entrypoint
status: done
priority: normal
depends_on: [T-L131]
blocks: [T-P017, T-P019, T-P020, T-P021, T-E112]
claimed_by: codex/t-l129-t-l135-worldgen-recipes
completed_date: 2026-05-12
linked_debt: []
linked_adr: [ADR-001, ADR-005]
created: 2026-05-12
updated: 2026-05-12
---

# T-L132: Expose A Recipe-Driven World Snapshot Entrypoint

## Result

- Added `generateWorldSnapshotFromRecipe()` to validate, compile, and execute recipe-backed worlds through the existing snapshot pipeline
- Reused the same legality checks, analysis, and tile materialization path as the settings-based generator
- Preserved the existing `GeneratedWorldSnapshot` contract so downstream consumers do not need a separate adapter

## Verification

- `pnpm --filter @civ/logic typecheck`
- `pnpm exec vitest run tests/worldgenRecipe.test.ts tests/worldgenInternalSplit.test.ts tests/worldgenGoldenFixtures.test.ts tests/riverGeneration.test.ts tests/worldgenBenchmarks.test.ts tests/terrainValidation.test.ts`
- `pnpm --filter @civ/portal typecheck`
- `pnpm --filter @civ/engine typecheck`
- `git diff --check`
