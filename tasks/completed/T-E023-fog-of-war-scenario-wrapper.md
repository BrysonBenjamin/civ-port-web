---
id: T-E023
domain: engine
title: Add a dedicated FogOfWarScenario wrapper
status: done
priority: normal
depends_on: [T-E021]
blocks: []
claimed_by: d928
completed_date: 2026-04-29
adr_impact: [ADR-005, ADR-006]
linked_debt: []
linked_adr: [ADR-005, ADR-006]
created: 2026-04-29
updated: 2026-04-29
---

# T-E023: FogOfWarScenario Wrapper

Added a dedicated `FogOfWarScenario.tsx` sandbox wrapper for iterating on the
tile visibility shader path independently of unit and logic scenarios.

## Result

- Created `apps/engine/src/environments/sandbox/scenarios/fog-of-war/FogOfWarScenario.tsx`
- Added scenario-local Leva controls for visibility mode, reveal radius, and fog-band depth
- Built deterministic visibility patterns that exercise unexplored, fogged, and
  fully visible tiles on the live terrain material stack
- Added a small scenario overlay that reports live counts for each visibility band
- Registered the fog-of-war wrapper in the new component registry

## Acceptance Criteria Met

- The scenario renders independently of the unit-instancing and logic-integration sandboxes
- All visibility bands are visible on demand without editing source data manually
- Scenario controls appear only when this scenario is active
- No GLSL-only debug path was introduced; the wrapper exercises the live TSL terrain stack

## Notes

The scenario reuses the shared island terrain helper so shader iteration still
passes through realistic biome and feature combinations rather than an overly
synthetic color field.
