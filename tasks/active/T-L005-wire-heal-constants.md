---
id: T-L005
domain: logic
title: Wire HEAL_PER_TURN and growth threshold to import from constants/index.ts
status: todo
priority: low
depends_on: []
blocks: []
claimed_by: null
linked_debt: [D-006, D-007]
linked_adr: [ADR-001]
created: 2026-04-27
updated: 2026-04-28
---

# T-L005: Wire HEAL_PER_TURN and Growth Threshold Constants

Remove duplicated inline constants in `systems/healingSystem.ts` and `systems/economy/growthSystem.ts` and replace with imports from `packages/logic/src/constants/index.ts`.

## Files to Change

- `packages/logic/src/systems/healingSystem.ts` — remove `const HEAL_PER_TURN = 5`, import from constants
- `packages/logic/src/systems/economy/growthSystem.ts` — remove inline growth threshold, import from constants

## Acceptance Criteria

- No inline magic numbers in either system file
- `HEAL_PER_TURN` defined once in `constants/index.ts`
- Growth threshold multiplier defined once in `constants/index.ts`
- All tests still pass

## Notes

Low priority — no behaviour change, pure deduplication. Can be bundled with any logic sprint.
