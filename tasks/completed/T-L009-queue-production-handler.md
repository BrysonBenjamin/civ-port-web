---
id: T-L009
domain: logic
title: Implement QUEUE_PRODUCTION command and handler for city production queues
status: done
priority: normal
linked_debt: []
linked_adr: [ADR-002]
created: 2026-04-27
completed_date: 2026-04-28
updated: 2026-04-28
---

# T-L009: Implement QUEUE_PRODUCTION Command

Add city production queue management to the logic package following the standard action checklist.

## Result

`QUEUE_PRODUCTION` now exists as a first-class action in `@civ/logic`.

- Added `QueueProductionCommand` to `packages/logic/src/types.ts`
- Added `packages/logic/src/actions/handlers/queueProduction.ts`
- Registered the action in `packages/logic/src/actions/registry.ts`
- Extended `packages/logic/src/systems/economy/productionSystem.ts` to advance queue progress each end turn and complete queued buildings
- Added focused coverage in `packages/logic/tests/queueProduction.test.ts`

## Steps (per ADR-002 action pattern)

1. Add `QUEUE_PRODUCTION` `Command` variant to `packages/logic/src/types.ts`
2. Create `packages/logic/src/actions/handlers/queueProduction.ts` implementing `GameAction<QueueProductionCommand>`
3. Register in `packages/logic/src/actions/registry.ts`

## Command Shape (proposed)

```typescript
type QueueProductionCommand = {
  type: 'QUEUE_PRODUCTION';
  cityId: string;
  item: ProductionItem;  // unit type, building type, or district type
};
```

## Acceptance Criteria

- Validate: city exists, player owns city, item is valid for the current city state
- Perform: append item to `city.production_queue` immutably
- Tests written for: valid queue, invalid city, already queued item
- `productionSystem.ts` consumes the queue head each turn and completes queued buildings

## Notes

The first implementation pass supports queueable `unit` and `building` items and uses city `matter` yield as the per-turn production input for queue progress.
