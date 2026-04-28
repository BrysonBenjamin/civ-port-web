---
id: T-L006
domain: logic
title: Migrate BASE_YIELDS and FEATURE_YIELD_BONUS tables to packages/logic constants
status: todo
priority: normal
depends_on: []
blocks: []
claimed_by: null
linked_debt: [D-005]
linked_adr: [ADR-001]
created: 2026-04-27
updated: 2026-04-28
---

# T-L006: Migrate Yield Tables to Logic Constants

Move `BASE_YIELDS` and `FEATURE_YIELD_BONUS` from `apps/portal/src/store/useGameStore.ts` into `packages/logic/src/constants/index.ts`.

## Why

Game balance data should live in the logic package, not in the portal UI shell. Currently, any consumer of yield calculations must import from the portal, which creates an inappropriate dependency. Moving these tables to the logic package makes them available to tests, AI evaluators, and other future consumers without portal coupling.

## Acceptance Criteria

- `BASE_YIELDS` exported from `packages/logic/src/constants/index.ts`
- `FEATURE_YIELD_BONUS` exported from `packages/logic/src/constants/index.ts`
- Portal imports from `@civ/logic` for both tables
- No duplicate definitions remain

## Notes

This may be bundled with T-L004 since both touch the portal/logic boundary for the same `useGameStore.ts` file.
