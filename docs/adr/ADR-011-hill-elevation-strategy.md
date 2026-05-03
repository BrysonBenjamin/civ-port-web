# ADR-011: Hill Elevation Strategy

**Date**: 2026-04-30
**Status**: Accepted
**Domain**: Engine

## Context

The engine now carries per-tile `elevation` and `featureType` metadata in the
GPU tile buffer, but hill rendering itself is still a follow-up visual task.
We need a strategy for turning that metadata into actual hill shapes without
breaking the current WebGPU + TSL renderer constraints:

- one instanced terrain mesh in `TileGrid.tsx`
- TSL node materials only (ADR-006)
- flat-top axial layout (ADR-007)
- display-only engine boundary (ADR-003)

The candidate approaches considered in `T-E100` were:

1. TSL vertex displacement on the shared hex prism geometry
2. Mesh swapping to a dedicated hill geometry variant
3. Per-instance Y scaling / offsetting plus shader seam cleanup

## Decision

Use **TSL vertex displacement on the shared instanced hex prism geometry** as
the hill-elevation strategy.

The implementation path is:

- keep a single instanced terrain mesh in `TileGrid.tsx`
- feed per-tile `elevation` through the ADR-005 buffer lane
- derive hill shaping in the TSL vertex path, not through CPU-side mesh swaps
- continue using `tile.elevation?: number` as the transport shape for authored
  or injected elevation metadata
- when `tile.elevation` is absent, derive a reasonable default in
  `@civ/math` from `baseTerrain` + `feature`

`T-E101` will implement the actual visible hill shaping and hill-aware normal
behavior on top of this contract.

## Why Not the Alternatives

### Mesh Swapping

Rejected because it fragments batching and forces the engine to manage multiple
terrain geometries or multiple instanced meshes for what is currently a single
draw-friendly terrain pass. It also complicates future feature, resource, and
improvement placement because different terrain variants would no longer share a
single geometric contract.

### Instance Y Scaling / Offsetting

Rejected because it only raises or stretches whole prisms, which creates hard
height discontinuities between neighbors and does not produce a convincing hill
silhouette on the top cap. It solves transport, but not the actual visual
problem.

## Consequences

### Easier

- preserves the existing single-mesh instancing model
- keeps hill logic inside the same TSL material path already responsible for
  terrain shading
- makes feature, resource, and improvement placement easier because all tile
  elevation still comes from one shared per-tile scalar

### Harder

- hill shaping must carefully distinguish cap behavior from cliff behavior so
  normals and splat transitions stay readable
- more of the terrain look will now be encoded in TSL node math rather than
  pre-authored geometry

## Implementing Tasks

- T-E100: hill elevation strategy spike and scaffolding
- T-E007: 6-float tile buffer expansion for `elevation` / `featureType`
- T-E101: exhaustive terrain splat and hill-aware normal mapping

