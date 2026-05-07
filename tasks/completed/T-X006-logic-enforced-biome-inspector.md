---
id: T-X006
domain: cross
title: Enforce Civ-style tile legality in the Biome Inspector sandbox
status: done
priority: high
completed_date: 2026-05-06
adr_impact: [ADR-001, ADR-005, ADR-006, ADR-008]
linked_debt: []
linked_adr: [ADR-001, ADR-005, ADR-006, ADR-008]
created: 2026-05-05
updated: 2026-05-06
---

# T-X006: Logic-Enforced Biome Inspector

Wired the sandbox biome inspector to a pure logic validator so illegal terrain /
elevation / feature combinations are blocked before they mutate the preview
buffer.

## Result

- Added logic-owned terrain validation exports in `@civ/logic`
- Encoded strict placement rules for mountains, hills, oasis, ice, reef,
  forest, rainforest, marsh, floodplains, volcanoes, and volcanic soil
- Updated `BiomeInspectorScenario.tsx` to keep the last known valid scene,
  display human-readable error feedback, and refuse to push invalid snapshots
  into the engine scene
- Kept the sandbox dependent on the public logic package surface instead of deep
  internal imports

## Verification

- `apps/engine/src/environments/sandbox/scenarios/terrain/BiomeInspectorScenario.tsx`
  uses `validateTileSnapshot` from `@civ/logic`
- Invalid combinations now render an error overlay and preserve the last valid
  preview tile

## Relevant Files

- `packages/logic/src/utils/terrainValidation.ts`
- `packages/logic/src/utils/index.ts`
- `packages/logic/src/index.ts`
- `apps/engine/src/environments/sandbox/scenarios/terrain/BiomeInspectorScenario.tsx`

## Acceptance Criteria

- Validation logic lives entirely in `@civ/logic` with no DOM or Leva coupling
- The sandbox imports the validator without creating a circular dependency
- Invalid combinations display a human-readable error overlay
- The rendered tile stays on the last known valid state until the controls are
  returned to a legal configuration
