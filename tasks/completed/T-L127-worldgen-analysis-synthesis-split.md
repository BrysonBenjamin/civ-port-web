---
id: T-L127
domain: logic
title: Split worldgen analysis from synthesis
status: done
priority: normal
depends_on: [T-L121]
blocks: []
claimed_by: codex/t-l121-t-l127-worldgen-split
completed_date: 2026-05-12
linked_debt: []
linked_adr: [ADR-001, ADR-005]
created: 2026-05-12
updated: 2026-05-12
---

# T-L127: Split Worldgen Analysis From Synthesis

## Result

- Moved summary building, spawn diagnostics, and debug projection work into
  `packages/logic/src/worldgen/analysis.ts`
- Added a synthesis-only `generateWorldSynthesis()` path so callers can skip
  expensive analysis when they only need the map
- Preserved the `GeneratedWorldSnapshot` contract for existing consumers while
  keeping analysis composable

## Verification

- `pnpm --filter @civ/logic typecheck`
- `pnpm exec vitest run tests/worldgenGoldenFixtures.test.ts tests/worldgenBenchmarks.test.ts`
- `git diff --check`
