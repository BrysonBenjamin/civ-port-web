---
id: T-L102
domain: logic
title: Add builder harvest and clear actions for features and resources
status: done
priority: high
completed_date: 2026-04-30
adr_impact: [ADR-001, ADR-002]
linked_debt: []
linked_adr: [ADR-001, ADR-002]
created: 2026-04-30
updated: 2026-04-30
---

# T-L102: Harvest / Clear Action Handlers

Implemented builder-driven harvest actions that clear features or harvest
non-strategic resources through the real state model and award burst yields to
the owning player's treasury.

## Result

- Added `HARVEST_FEATURE` and `HARVEST_RESOURCE` commands plus registered action
  handlers in the shared action registry
- Reused the builder-charge, ownership, and unlock-validation patterns already
  established for tile improvement flows
- Cleared feature and resource state immutably from the tile while preserving
  the rest of the map and unit state
- Routed burst yields through the real economy model with deterministic
  era-and-turn scaling rather than inventing a separate city stockpile model
- Added dedicated harvest tests covering unlock failures, successful clears,
  treasury payouts, builder exhaustion, and invalid-command behavior through
  `produceNextState()`

## Verification

- `pnpm --filter @civ/logic typecheck`
- `pnpm --filter @civ/logic test`
