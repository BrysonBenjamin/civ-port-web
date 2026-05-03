---
id: T-E100
domain: engine
title: Architectural spike: hill elevation rendering strategy and elevation-data plumbing
status: in-progress
priority: high
depends_on: []
blocks: [T-E101]
claimed_by: "a278/civ-port-web@HEAD"
linked_debt: []
linked_adr: [ADR-005, ADR-006, ADR-007]
created: 2026-04-30
updated: 2026-04-30
---

# T-E100: Hill Elevation Rendering Strategy Spike

Determine the best engine-side approach for rendering hill elevation across the
hex grid without breaking the current WebGPU + TSL terrain path.

## Why This Task Is Shaped This Way

The repo already ships the ADR-005 tile buffer as 6 floats per tile and already
carries optional `elevation` metadata through `@civ/protocol` and `@civ/math`.
There is no shared `TerrainElevation` enum today; the current contract is
`Tile` plus optional numeric `elevation` / `visibility`, with
`feature: "hills"` still carrying the hill terrain semantic.

This spike should evaluate how to turn that existing data lane into actual hill
visuals before a production implementation task lands.

## Investigation Scope

Evaluate these approaches against the current engine stack:

1. TSL vertex displacement in `apps/engine/src/TileGrid.tsx` and/or
   `apps/engine/src/renderer/materials/SplatMaterial.ts`, using the existing
   `elevation` buffer lane to displace vertex Y while preserving the current
   hex prism and cliff shading model.
2. Mesh swapping or multi-geometry instancing for hill tiles, replacing the
   default `cylinderGeometry` path with a dedicated hill mesh variant while
   preserving chunk-friendly instancing.
3. Per-instance Y scale and offset derived from buffer elevation, combined with
   a TSL edge or blend treatment to reduce visible seams between adjacent tiles.

## Evaluation Criteria

- Must remain compatible with ADR-006: TSL node materials only, no GLSL
  fallback.
- Must preserve the ADR-005 buffer contract
  `[q, r, terrainType, elevation, featureType, visibility]`.
- Must keep the engine display-only per ADR-003 and the engine agent rules.
- Must stay compatible with future terrain-edge polish work, including
  procedural border treatments and terrain transition blending.
- Must preserve plausible normals and cliff shading across mixed-height
  neighbors.
- Must maintain instancing efficiency and avoid regressing draw-call behavior
  for large sandbox maps and future megahex chunking.

## Deliverables

1. Write the next ADR in sequence,
   `docs/adr/ADR-011-hill-elevation-strategy.md`, unless another ADR lands
   first and changes the next available number.
2. Document whether authored elevation should continue to flow as
   `tile.elevation?: number`, or whether a dedicated shared type should be
   introduced later.
3. Scaffold the minimal code changes needed so the chosen elevation path can
   consume the existing `EngineTileSnapshot.elevation` /
   `BufferTile.elevation` contract end-to-end.
4. Name the concrete follow-on implementation task that should execute the ADR
   after the spike is complete. This session has now reserved `T-E101` for the
   first implementation follow-up.

## Relevant Files

- `apps/engine/src/TileGrid.tsx`
- `apps/engine/src/renderer/materials/SplatMaterial.ts`
- `apps/engine/src/HexPillar.tsx`
- `packages/math/src/bufferMath.ts`
- `packages/protocol/src/index.ts`
- `packages/types/src/index.ts`
- `docs/adr/ADR-005-float32array-buffer-format.md`
- `apps/engine/src/environments/sandbox/scenarios/index.ts`

## Acceptance Criteria

- Clear recommendation among the three candidate rendering strategies
- Trade-off analysis includes normals, seams, TSL compatibility, and
  instancing cost
- ADR draft path and number are explicit and match the repo's current ADR
  sequence
- The task does not assume a nonexistent `TerrainElevation` enum; it reconciles
  that concept with the current shared types
- A follow-on implementation task is identified without blocking on speculative
  type work
