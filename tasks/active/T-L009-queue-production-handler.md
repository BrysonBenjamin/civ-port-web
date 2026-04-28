---
id: T-L009
domain: logic
title: Implement QUEUE_PRODUCTION command and handler for city production queues
status: todo
priority: normal
depends_on: []
blocks: []
claimed_by: null
linked_debt: []
linked_adr: [ADR-002]
created: 2026-04-27
updated: 2026-04-28
---

# T-L009: Implement QUEUE_PRODUCTION Command

Add city production queue management to the logic package following the standard action checklist.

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

- Validate: city exists, player owns city, item is valid for city's current state
- Perform: append item to `city.productionQueue` (immutable spread)
- Tests written for: valid queue, invalid city, already queued item
- `productionSystem.ts` consumes the queue head each turn (may need to update existing system)

## Notes

See `docs/architecture/action-system-pipeline.md` for the full action checklist.
