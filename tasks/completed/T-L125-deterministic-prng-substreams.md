---
id: T-L125
domain: logic
title: Lock deterministic PRNG substreams per worldgen pass
status: done
priority: normal
depends_on: [T-L123]
blocks: []
claimed_by: codex/t-l124-t-l133-worldgen-internal-split
completed_date: 2026-05-12
linked_debt: []
linked_adr: [ADR-001]
created: 2026-05-12
updated: 2026-05-12
---

# T-L125: Lock Deterministic PRNG Substreams Per Pass

## Result

- Added `packages/logic/src/worldgen/random.ts` with explicit pass labels for
  deterministic substream derivation
- Preserved the existing seeded output by mapping the current pass labels to
  the historical constants
- Replaced ad hoc seed XORs in the active worldgen path with named substreams

## Verification

- `pnpm --filter @civ/logic typecheck`
- `pnpm exec vitest run tests/worldgenInternalSplit.test.ts tests/worldgenGoldenFixtures.test.ts tests/worldgenBenchmarks.test.ts tests/riverGeneration.test.ts tests/terrainValidation.test.ts`
