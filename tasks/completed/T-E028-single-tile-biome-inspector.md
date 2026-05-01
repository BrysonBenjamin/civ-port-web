---
id: T-E028
domain: engine
title: Add a single-tile biome inspector scenario for terrain and feature tuning
status: done
priority: high
depends_on: []
blocks: [T-E029, T-E030]
claimed_by: d928
completed_date: 2026-04-30
adr_impact: [ADR-005, ADR-006, ADR-007]
linked_debt: []
linked_adr: [ADR-005, ADR-006, ADR-007]
created: 2026-04-29
updated: 2026-04-30
---

# T-E028: Single Tile Biome Inspector

Implemented a dedicated one-tile sandbox scenario so technical artists can tune
terrain type, elevation, feature state, and camera framing without large-scene
noise.

## Result

- Added `BiomeInspectorScenario.tsx` under
  `apps/engine/src/environments/sandbox/scenarios/terrain/`
- Registered the inspector in the shared sandbox scenario registry
- Extended the sandbox-only scenario context with a small viewport-preset seam
  so scenarios can request tighter camera framing without forking the shared
  renderer shell
- Threaded that viewport preset through `SandboxRoot.tsx` into
  `EngineViewport.tsx`
- Built the scenario on the existing `EngineSceneData` pipeline, generating a
  one-tile snapshot at `(q: 0, r: 0)` with visibility locked to `2.0`
- Exposed Leva controls for live ADR-005 terrain IDs, feature IDs, and a
  normalized elevation float

## Acceptance Criteria Met

- The sandbox now includes a dedicated single-tile biome inspector
- Terrain, elevation, and feature changes reflow immediately through the live
  6-float tile-buffer path
- The inspector stays on the shared WebGPU + TSL renderer rather than mounting
  a parallel preview path
- Camera framing is locked tightly enough for material inspection and orbiting
