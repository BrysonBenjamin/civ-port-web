---
id: T-L008
domain: logic
title: Implement visibilitySystem.ts (fog-of-war reveal) and add to SYSTEM_PIPELINE
status: done
priority: normal
depends_on: []
blocks: []
linked_debt: [D-008]
linked_adr: [ADR-005]
created: 2026-04-27
completed_date: 2026-04-28
updated: 2026-04-28
---

# T-L008: Implement visibilitySystem.ts

Implement fog-of-war tile reveal computation as a new system in `packages/logic/src/systems/`.

## Result

`visibilitySystem.ts` now ships in `@civ/logic` and is wired into the end-turn pipeline.

- Added `packages/logic/src/systems/visibilitySystem.ts`
- Added `runVisibilitySystem` to `SYSTEM_PIPELINE`
- Added coverage in `packages/logic/tests/visibility.test.ts`
- Seeded initial visibility from starting unit positions in `packages/logic/src/state/initial.ts`

## Readiness

**T-E007 completed on 2026-04-28** — the ADR-005 v2 buffer now ships with a dedicated `visibility` slot (`[q, r, terrainType, elevation, featureType, visibility]`), so this system is no longer blocked on engine work.

## Acceptance Criteria

- `visibilitySystem.ts` exported as `(state: GameState) => GameState`
- Added to `SYSTEM_PIPELINE` in `systems/pipeline.ts`
- Tests written for reveal/unrevealed tile transitions
- No mutation of previous state (spread operators only, ADR-001)

## Notes

The first implementation pass updates `Player.visibility` from friendly unit positions and preserves the `unexplored → visible → fog_of_war` state transitions. Renderer-side projection of that visibility map onto numeric tile payloads remains a separate bridge concern outside this task.
