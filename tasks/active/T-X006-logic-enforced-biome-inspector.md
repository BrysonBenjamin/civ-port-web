---
id: T-X006
domain: cross
title: Enforce Civ-style tile legality in the Biome Inspector sandbox
status: in-progress
priority: high
depends_on: [T-L108]
blocks: []
claimed_by: b92a/civ-port-web@HEAD
linked_debt: []
linked_adr: [ADR-001, ADR-005, ADR-006, ADR-008]
created: 2026-05-05
updated: 2026-05-05
---

# T-X006: Logic-Enforced Biome Inspector

Wire the sandbox biome inspector to a pure logic validator so illegal terrain /
elevation / feature combinations are blocked before they mutate the preview
buffer.

## Blocked By

`T-L108` needs to finish the expansion-era feature roster so the validator does
not codify a half-complete set of legality rules.

## Scope

- Add `packages/logic/src/utils/terrainValidation.ts` exporting
  `validateTileConfiguration(terrain, elevation, feature)`
- Encode strict placement rules for mountains, hills, oasis, ice, reef,
  forest, rainforest, marsh, and any newly-added volcano-related states
- Re-export the validator from `@civ/logic` so the sandbox can import it
  without reaching into deep internal paths
- Update `BiomeInspectorScenario.tsx` to hold the last known valid buffer,
  display an overlay reason when a combination is invalid, and refuse to push
  illegal snapshots into the engine scene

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
