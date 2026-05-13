---
id: T-L124
domain: logic
title: Introduce typed worldgen draft buffers
status: done
priority: high
depends_on: [T-L123]
blocks: [T-E114]
claimed_by: codex/t-l124-t-l133-worldgen-internal-split
completed_date: 2026-05-12
linked_debt: []
linked_adr: [ADR-005]
created: 2026-05-12
updated: 2026-05-12
---

# T-L124: Introduce Typed Worldgen Draft Buffers

## Result

- Added `packages/logic/src/worldgen/draft.ts` with row-major typed scratch
  buffers for the hot numeric worldgen fields
- Switched base sample generation to fill the draft buffers before
  materializing the sample record
- Kept the public snapshot contract unchanged while the internal storage moved
  onto typed arrays

## Verification

- `pnpm --filter @civ/logic typecheck`
- `pnpm exec vitest run tests/worldgenInternalSplit.test.ts tests/worldgenGoldenFixtures.test.ts tests/worldgenBenchmarks.test.ts tests/riverGeneration.test.ts tests/terrainValidation.test.ts`
