---
id: T-L126
domain: logic
title: Extract hydrology into dedicated worldgen modules
status: done
priority: high
depends_on: [T-L123, T-L119, T-L120, T-X009]
blocks: []
claimed_by: codex/t-l124-t-l133-worldgen-internal-split
completed_date: 2026-05-12
linked_debt: []
linked_adr: [ADR-001, ADR-005, ADR-007, ADR-008]
created: 2026-05-12
updated: 2026-05-12
---

# T-L126: Extract Hydrology Into Dedicated Worldgen Modules

## Result

- Added `packages/logic/src/worldgen/hydrology.ts` with the river routing,
  inland lake, cliff, and floodplain logic
- Updated the synthesis pipeline to delegate the hydrology stage through the
  extracted module
- Kept the river and floodplain behavior covered by the existing regression
  suite while the code moved

## Verification

- `pnpm --filter @civ/logic typecheck`
- `pnpm exec vitest run tests/worldgenInternalSplit.test.ts tests/worldgenGoldenFixtures.test.ts tests/worldgenBenchmarks.test.ts tests/riverGeneration.test.ts tests/terrainValidation.test.ts`
