---
id: T-L008
domain: logic
title: Implement visibilitySystem.ts (fog-of-war reveal) and add to SYSTEM_PIPELINE
status: todo
priority: normal
depends_on: []
blocks: []
claimed_by: null
linked_debt: [D-008]
linked_adr: [ADR-005]
created: 2026-04-27
updated: 2026-04-28
---

# T-L008: Implement visibilitySystem.ts

Implement fog-of-war tile reveal computation as a new system in `packages/logic/src/systems/`.

## Readiness

**T-E007 completed on 2026-04-28** — the ADR-005 v2 buffer now ships with a dedicated `visibility` slot (`[q, r, terrainType, elevation, featureType, visibility]`), so this system is no longer blocked on engine work.

## Acceptance Criteria

- `visibilitySystem.ts` exported as `(state: GameState) => GameState`
- Added to `SYSTEM_PIPELINE` in `systems/pipeline.ts`
- Tests written for reveal/unrevealed tile transitions
- No mutation of previous state (spread operators only, ADR-001)

## Notes

System runs at end-of-turn (alongside production/growth/healing systems). Should compute line-of-sight from all friendly unit positions and update `tile.visibility` accordingly. Implementation can now target the shipped ADR-005 v2 buffer layout directly.
