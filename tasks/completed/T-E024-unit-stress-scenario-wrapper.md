---
id: T-E024
domain: engine
title: Add a dedicated UnitStressScenario wrapper
status: done
priority: high
depends_on: [T-E021]
blocks: []
claimed_by: d928
completed_date: 2026-04-29
adr_impact: [ADR-006, ADR-007]
linked_debt: []
linked_adr: [ADR-006, ADR-007]
created: 2026-04-29
updated: 2026-04-29
---

# T-E024: UnitStressScenario Wrapper

Added a dedicated `UnitStressScenario.tsx` sandbox wrapper for validating the
new instanced-unit path under high counts and repeated movement updates.

## Result

- Created `apps/engine/src/environments/sandbox/scenarios/unit-instancing/UnitStressScenario.tsx`
- Added scenario-local Leva controls for unit count, animation, and movement tick cadence
- Generated deterministic large-count unit sets with multiple `type_id` buckets
  so the new `UnitManager` instancing path stays exercised
- Drove movement by refreshing sandbox scene snapshots rather than widening the
  reusable `UnitManager` API with sandbox-only props
- Registered the stress wrapper in the component registry and preserved the
  prior baseline coverage through the new registry model

## Acceptance Criteria Met

- The scenario can render a 500-unit default load without touching the production boot path
- Scenario-local controls appear only while this scenario is active
- Unit placement and motion continue to respect the shared axial world transform
- The scenario remains isolated from fog-of-war and logic-integration failures

## Notes

The movement path intentionally uses discrete deterministic target updates so
the existing per-instance lerp logic inside `UnitManager.tsx` stays responsible
for interpolation quality.
