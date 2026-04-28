---
id: T-L005
domain: logic
title: Wire HEAL_PER_TURN and growth threshold to import from constants/index.ts
status: done
priority: low
linked_debt: [D-006, D-007]
linked_adr: [ADR-001]
created: 2026-04-27
completed_date: 2026-04-28
updated: 2026-04-28
---

# T-L005: Wire HEAL_PER_TURN and Growth Threshold Constants

Remove duplicated inline constants in `systems/healingSystem.ts` and `systems/economy/growthSystem.ts` and replace with imports from `packages/logic/src/constants/index.ts`.

## Result

- `packages/logic/src/systems/healingSystem.ts` now imports `HEAL_PER_TURN` from `packages/logic/src/constants/index.ts`
- `packages/logic/src/systems/economy/growthSystem.ts` now imports `GROWTH_MATTER_THRESHOLD_MULTIPLIER` from `packages/logic/src/constants/index.ts`

## Acceptance Criteria

- No inline magic numbers in either system file
- `HEAL_PER_TURN` defined once in `constants/index.ts`
- Growth threshold multiplier defined once in `constants/index.ts`
- `pnpm --filter @civ/logic test` passes

## Notes

No behaviour change intended — this was pure constant deduplication within the headless logic package.
