---
id: T-L004
domain: logic
title: Migrate createInitialState() and generateHexMap() to packages/logic
status: done
priority: high
linked_debt: [D-001]
linked_adr: []
created: 2026-04-27
completed_date: 2026-04-28
updated: 2026-04-28
---

# T-L004: Migrate createInitialState() and generateHexMap()

Migrate `createInitialState()` and `generateHexMap()` from `apps/portal/src/store/useGameStore.ts` to `packages/logic/src/state/initial.ts`.

## Result

`createInitialState()` and `generateHexMap()` now live in `packages/logic/src/state/initial.ts`, `BASE_YIELDS` and `FEATURE_YIELD_BONUS` moved into `packages/logic/src/constants/index.ts`, and `apps/portal/src/store/useGameStore.ts` now imports `createInitialState()` from `@civ/logic`.

## Acceptance Criteria

- `createInitialState()` exported from `packages/logic/src/state/initial.ts`
- `generateHexMap()` exported from `packages/logic/src/state/initial.ts`
- `BASE_YIELDS` and `FEATURE_YIELD_BONUS` tables moved to `packages/logic/src/constants/index.ts` (addresses D-005)
- Portal's `useGameStore.ts` imports from `@civ/logic` instead of defining inline
- `pnpm --filter @civ/logic test` passes

## Notes

- The generator remains pure and deterministic, with no UI imports and no `Math.random()`
- Yield tables were bundled into the same migration so the cold-boot state lives entirely inside `@civ/logic`
