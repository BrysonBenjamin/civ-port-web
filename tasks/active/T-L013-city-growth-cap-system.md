---
id: T-L013
domain: logic
title: City growth cap system
status: todo
priority: normal
depends_on: []
blocks: []
claimed_by: null
linked_debt: [D-007]
linked_adr: []
created: 2026-04-30
updated: 2026-04-30
---

# T-L013: City Growth Cap System

Population growth should be gated by housing. Add a `housing` field to the city entity; `growthSystem.ts` should skip growth when `population >= housing`.

## What to Do

1. Add `housing: number` to the city entity type in `packages/logic/src/types.ts`
2. Update `packages/logic/src/systems/economy/growthSystem.ts` to check `population >= housing` before applying growth
3. Set a sensible default housing value in initial city state

## Acceptance Criteria

- Cities with `population >= housing` do not grow past the cap
- Cities with available housing still grow normally
- Existing tests pass; add a test for the cap behavior
