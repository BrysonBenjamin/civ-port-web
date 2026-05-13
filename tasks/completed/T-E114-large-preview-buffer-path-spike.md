---
id: T-E114
domain: engine
title: Spike a faster buffer path for large worldgen previews
status: done
priority: low
depends_on: [T-L124, T-E112]
blocks: []
claimed_by: codex/t-e111-t-e114-worldgen-preview
completed_date: 2026-05-12
linked_debt: []
linked_adr: [ADR-005, ADR-006]
created: 2026-05-12
updated: 2026-05-12
---

# T-E114: Spike A Faster Buffer Path For Large Worldgen Previews

## Result

Ran a large-preview spike in
`packages/logic/tests/worldgenPreviewBufferSpike.test.ts` and found that the
current preview buffer packing path is still tiny compared with worldgen
synthesis, so the recommendation is to keep the existing path and optimize the
generator first.

## Scope

- Evaluate whether rapid preview sessions need a more direct path from finalized
  worldgen data into GPU-ready buffers
- Identify whether the optimization belongs in `@civ/math`, `@civ/logic`, or is
  unnecessary
- Focus on large-map preview workloads rather than normal game startup only
- End with a design recommendation, not necessarily a production change

## Acceptance Criteria

- The spike produces a clear recommendation on whether a faster preview buffer
  path is worth pursuing
- The decision is grounded in large-preview workflow data rather than guesswork
- Ownership of any follow-up implementation is clearly identified

## Verification

- `pnpm exec vitest run tests/worldgenPreviewBufferSpike.test.ts tests/worldgenRecipe.test.ts tests/worldgenGoldenFixtures.test.ts tests/worldgenBenchmarks.test.ts tests/worldgenInternalSplit.test.ts tests/riverGeneration.test.ts`
- `pnpm --filter @civ/logic typecheck`
- `pnpm --filter @civ/portal typecheck`
- `pnpm --filter @civ/engine typecheck`
