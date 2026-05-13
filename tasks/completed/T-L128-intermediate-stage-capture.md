---
id: T-L128
domain: logic
title: Add optional intermediate stage capture to worldgen
status: done
priority: normal
depends_on: [T-L123, T-L127]
blocks: [T-E111, T-E112, T-P023]
claimed_by: codex/t-l124-t-l133-worldgen-internal-split
completed_date: 2026-05-12
linked_debt: []
linked_adr: [ADR-005]
created: 2026-05-12
updated: 2026-05-12
---

# T-L128: Add Optional Intermediate Stage Capture To Worldgen

## Result

- Extended `generateWorldSynthesis()` and `generateWorldSnapshot()` with an
  optional capture request
- Added named stage snapshots for `landmass`, `climate`, `hydrology`, and
  `assembly`
- Kept stage capture opt-in so the default generation contract stays light

## Verification

- `pnpm --filter @civ/logic typecheck`
- `pnpm exec vitest run tests/worldgenInternalSplit.test.ts tests/worldgenGoldenFixtures.test.ts tests/worldgenBenchmarks.test.ts tests/riverGeneration.test.ts tests/terrainValidation.test.ts`
