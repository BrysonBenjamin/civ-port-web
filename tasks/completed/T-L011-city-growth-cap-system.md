---
id: T-L011
domain: logic
title: Implement city growth cap system via housing in growthSystem.ts
status: done
priority: normal
completed_date: 2026-04-29
adr_impact: [ADR-001]
linked_debt: []
linked_adr: [ADR-001]
created: 2026-04-29
updated: 2026-04-29
---

# T-L011: City Growth Cap System

Implemented housing-backed population caps in `packages/logic` so city growth
stalls cleanly once `population >= housing` instead of growing without a cap.

## Result

- Added `housing` to the canonical `City` interface in `packages/logic/src/types.ts`
- Added `STARTING_CITY_HOUSING` to `packages/logic/src/constants/index.ts`
- Seeded newly founded cities with starting housing in `FoundCityAction`
- Updated `FoundCityAction` to clean up the consumed settler from `unitSlots`
  as well as `units` and `map[*].unitIds`
- Added a growth-system guard that returns the city unchanged when the housing
  cap has been reached
- Appended a stagnation log entry when growth is skipped for lack of housing
- Added focused coverage for housing-capped growth and founded-city housing
  initialization
- Updated existing city fixtures to satisfy the stricter `City` contract

## Acceptance Criteria Met

- Cities now carry a strictly typed `housing` field
- Growth is skipped when `population >= housing`
- No population increment occurs after the cap is reached
- A player-facing log message explains the stalled growth
- No treasury deduction path was introduced when growth is skipped

## Notes

`packages/logic/src/state/initial.ts` did not need a direct change in this
checkout because the default initial state still starts with zero cities; the
new founding path is now the canonical place that seeds baseline housing.
