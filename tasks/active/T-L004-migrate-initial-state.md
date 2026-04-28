---
id: T-L004
domain: logic
title: Migrate createInitialState() and generateHexMap() to packages/logic
status: todo
priority: high
depends_on: []
blocks: []
claimed_by: null
linked_debt: [D-001]
linked_adr: []
created: 2026-04-27
updated: 2026-04-28
---

# T-L004: Migrate createInitialState() and generateHexMap()

Migrate `createInitialState()` and `generateHexMap()` from `apps/portal/src/store/useGameStore.ts` to `packages/logic/src/state/initial.ts`.

## Why

`packages/logic` is supposed to be a self-contained headless state machine, but its `initial.ts` is currently a stub placeholder. The actual map/state factory lives in the portal store, creating a hard dependency between the logic package and the portal. Completing this migration unblocks logic package independence — it can be tested and consumed without instantiating the portal.

## Acceptance Criteria

- `createInitialState()` exported from `packages/logic/src/state/initial.ts`
- `generateHexMap()` exported from `packages/logic/src/state/initial.ts`
- `BASE_YIELDS` and `FEATURE_YIELD_BONUS` tables moved to `packages/logic/src/constants/index.ts` (addresses D-005)
- Portal's `useGameStore.ts` imports from `@civ/logic` instead of defining inline
- All existing tests still pass (`pnpm test` in packages/logic)

## Notes

- `generateHexMap()` must use `PRNG.nextRandom(state.randomSeed)` — no `Math.random()` (ADR-001)
- Yield tables migration can be bundled here since it's the same file boundary (combines D-001 + D-005)
