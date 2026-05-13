---
id: T-L136
domain: logic
title: Benchmark worldgen across target map sizes
status: done
priority: normal
depends_on: []
blocks: []
claimed_by: codex/t-l134-t-l136-t-p018-t-p022
completed_date: 2026-05-12
adr_impact: [ADR-001, ADR-005]
linked_debt: []
linked_adr: [ADR-005]
created: 2026-05-12
updated: 2026-05-12
---

# T-L136: Benchmark Worldgen Across Target Map Sizes

Added a repeatable logic benchmark harness for 32x32, 48x48, and 80x80 worlds
and exposed it through a dedicated `bench:worldgen` script in
`packages/logic/package.json`.

## Result

- Added `packages/logic/tests/worldgenBenchmarks.test.ts`
- Benchmark output now reports `generateHexMap`, `generateWorldSnapshot`, and
  `createInitialState` timing rows per target size
- Kept the benchmark deterministic with fixed seeds and repeat counts so future
  refactors can compare before/after behavior locally

## Verification

- `pnpm exec vitest run tests/worldgenBenchmarks.test.ts`
- `pnpm exec vitest run tests/worldgenGoldenFixtures.test.ts tests/worldgenBenchmarks.test.ts`
- `pnpm --filter @civ/logic typecheck`
