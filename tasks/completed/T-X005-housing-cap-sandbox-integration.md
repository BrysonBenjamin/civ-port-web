---
id: T-X005
domain: cross
title: Add a HousingCapScenario wrapper for sandbox logic integration
status: done
priority: normal
depends_on: [T-E021]
blocks: []
claimed_by: d928
completed_date: 2026-04-29
adr_impact: [ADR-001, ADR-003, ADR-005]
linked_debt: []
linked_adr: [ADR-001, ADR-003, ADR-005]
created: 2026-04-29
updated: 2026-04-29
---

# T-X005: HousingCapScenario Logic Integration

Added a focused `HousingCapScenario.tsx` sandbox wrapper that projects a
deterministic `@civ/logic` game state into the engine and demonstrates city
growth stalling at the housing cap.

## Result

- Created `apps/engine/src/environments/sandbox/scenarios/logic-integration/HousingCapScenario.tsx`
- Built a deterministic one-city logic fixture that uses `produceNextState()`
  and the live growth system to advance turns
- Re-projected the logic state into `EngineSceneData` snapshots with numeric
  visibility values aligned to the ADR-005 tile buffer contract
- Added scenario-local controls for initial population, housing, and turn-burst size
- Exposed manual turn-advance and reset actions in the scenario overlay so the
  housing stall moment is easy to inspect
- Reused the existing shared snapshot flow via repeated `INIT_MAP` updates
  instead of widening the production IPC contract with a new delta message type

## Acceptance Criteria Met

- The scenario visibly demonstrates growth progressing and then stalling at the housing cap
- The engine continues to consume renderer updates through the shared snapshot flow
- No production-engine mutation or command-resolution logic was added to live runtime paths
- No hidden IPC protocol expansion was introduced; the scenario ships without a new delta message

## Notes

This wrapper is intentionally the first sandbox that crosses the engine/logic
boundary. Keeping the bridge as “logic state -> projected snapshot -> existing
render IPC path” makes the integration useful without eroding the engine’s
display-only role.
