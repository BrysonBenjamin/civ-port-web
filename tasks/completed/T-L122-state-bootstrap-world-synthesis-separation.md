---
id: T-L122
domain: logic
title: Separate initial-state bootstrap from world synthesis
status: done
priority: high
depends_on: [T-L121]
blocks: []
claimed_by: codex/t-l121-t-l127-worldgen-split
completed_date: 2026-05-12
linked_debt: []
linked_adr: [ADR-001, ADR-005, ADR-007]
created: 2026-05-12
updated: 2026-05-12
---

# T-L122: Separate State Bootstrap From World Synthesis

## Result

- Moved starting player/unit assembly into `packages/logic/src/state/bootstrap.ts`
- Added `createInitialStateFromSnapshot()` so bootstrap can consume a prepared
  world snapshot directly
- Kept `createInitialState()` backward compatible while the world synthesis path
  stays independent

## Verification

- `pnpm --filter @civ/logic typecheck`
- `pnpm exec vitest run tests/visibility.test.ts tests/worldgenBenchmarks.test.ts`
- `git diff --check`
