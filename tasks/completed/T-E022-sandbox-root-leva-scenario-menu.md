---
id: T-E022
domain: engine
title: Refactor SandboxRoot to use a Leva-driven scenario menu
status: done
priority: normal
depends_on: [T-E021]
blocks: []
claimed_by: d928
completed_date: 2026-04-29
adr_impact: [ADR-003, ADR-006]
linked_debt: []
linked_adr: [ADR-003, ADR-006]
created: 2026-04-29
updated: 2026-04-29
---

# T-E022: Leva Scenario Menu in SandboxRoot

Replaced the handwritten Sandbox scenario-selection sidebar with a Leva-driven
test-environment menu that hot-swaps active scenario wrappers inside the shared
viewport shell.

## Result

- Added a `useControls('Test Environment', ...)` selector for the active scenario
- Mounted the selected scenario component as a child of `EngineViewport`
- Kept the shared renderer production-safe by extending `EngineViewport` with a
  general `children` overlay slot instead of sandbox-specific coupling
- Preserved sandbox observability with a reusable event-log overlay plus a Leva
  toggle for the stats panel
- Simplified portal-to-engine simulation so sandbox scene loads and message
  updates flow through one local dispatch path

## Acceptance Criteria Met

- Scenario selection is available through Leva rather than the old custom dropdown
- The active scenario component mounts inside `EngineViewport` and hot-swaps cleanly
- Sandbox observability remains available through the event log and stats toggle
- No browser reload is required to switch scenarios
- The production engine route remains unaffected

## Notes

The old manual `INIT_MAP`/`UNIT_MOVE` form controls were intentionally removed
because the new scenario wrappers now own their own test inputs. That keeps
`SandboxRoot.tsx` small and avoids rebuilding the previous monolith with a
different control library.
