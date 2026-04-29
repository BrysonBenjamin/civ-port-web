---
id: T-L006
domain: logic
title: Migrate BASE_YIELDS and FEATURE_YIELD_BONUS tables to packages/logic constants
status: done
priority: normal
linked_debt: [D-005]
linked_adr: [ADR-001]
created: 2026-04-27
completed_date: 2026-04-28
updated: 2026-04-28
---

# T-L006: Migrate Yield Tables to Logic Constants

Move `BASE_YIELDS` and `FEATURE_YIELD_BONUS` from `apps/portal/src/store/useGameStore.ts` into `packages/logic/src/constants/index.ts`.

## Result

This migration was already completed as part of `T-L004`.

- `BASE_YIELDS` and `FEATURE_YIELD_BONUS` are exported from `packages/logic/src/constants/index.ts`
- `packages/logic/src/state/initial.ts` consumes the shared constants for map/bootstrap yield calculation
- `apps/portal/src/store/useGameStore.ts` no longer contains duplicate yield-table definitions

## Why

Game balance data should live in the logic package, not in the portal UI shell. Currently, any consumer of yield calculations must import from the portal, which creates an inappropriate dependency. Moving these tables to the logic package makes them available to tests, AI evaluators, and other future consumers without portal coupling.

## Acceptance Criteria

- `BASE_YIELDS` exported from `packages/logic/src/constants/index.ts`
- `FEATURE_YIELD_BONUS` exported from `packages/logic/src/constants/index.ts`
- No duplicate definitions remain in `apps/portal/src/store/useGameStore.ts`
- Yield calculation data is owned by `@civ/logic`, not the portal

## Notes

This was bundled with `T-L004`, which moved the initial-state path into `@civ/logic` and absorbed the yield-table migration along the way.
