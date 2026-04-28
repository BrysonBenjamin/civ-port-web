---
id: T-L008
domain: logic
title: Implement visibilitySystem.ts (fog-of-war reveal) and add to SYSTEM_PIPELINE
status: blocked
priority: normal
depends_on: [T-E007]
blocks: []
claimed_by: null
linked_debt: [D-008]
linked_adr: [ADR-005]
created: 2026-04-27
updated: 2026-04-28
---

# T-L008: Implement visibilitySystem.ts

Implement fog-of-war tile reveal computation as a new system in `packages/logic/src/systems/`.

## Blocked By

**T-E007** — The visibility field needs to be promoted to a dedicated slot in the ADR-005 v2 buffer (6 floats/tile). Until the buffer expansion ships, visibility cannot be efficiently round-tripped to the GPU.

## Acceptance Criteria

- `visibilitySystem.ts` exported as `(state: GameState) => GameState`
- Added to `SYSTEM_PIPELINE` in `systems/pipeline.ts`
- Tests written for reveal/unrevealed tile transitions
- No mutation of previous state (spread operators only, ADR-001)

## Notes

System runs at end-of-turn (alongside production/growth/healing systems). Should compute line-of-sight from all friendly unit positions and update `tile.visibility` accordingly. Implementation approach to be defined once ADR-005 v2 buffer layout is confirmed.
