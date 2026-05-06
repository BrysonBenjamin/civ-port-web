---
id: T-E035
domain: engine
title: Expand the tile buffer to carry edge masks and resource IDs
status: in-progress
priority: high
depends_on: [T-L107]
blocks: [T-E103]
claimed_by: b92a/civ-port-web@HEAD
linked_debt: []
linked_adr: [ADR-003, ADR-005, ADR-006, ADR-007]
created: 2026-05-05
updated: 2026-05-05
---

# T-E035: Buffer Expansion II

Widen the shared GPU tile payload so the renderer can consume river / cliff edge
metadata and coordinate-level resource IDs without reaching back into ad hoc map
objects.

## Blocked By

`T-L107` must establish the shared edge-ownership contract first so the buffer
does not bake in a one-off engine encoding for rivers and cliffs.

## Scope

- Expand the `Float32Array` tile stride from `6` to `8`
- Reserve the new slots as
  `[q, r, terrainType, elevation, featureType, visibility, edgeMask, resourceId]`
- Update `packages/math/src/bufferMath.ts` and protocol-facing consumers to emit
  stable `edgeMask` and `resourceId` values
- Update `apps/engine/src/TileGrid.tsx` and follow-on renderer components so
  river splines, cliff meshes, and instanced resources can read the widened
  buffer without per-tile object lookups

## Relevant Files

- `packages/math/src/bufferMath.ts`
- `packages/math/src/index.ts`
- `packages/protocol/src/index.ts`
- `apps/engine/src/TileGrid.tsx`
- `apps/engine/src/FeatureAssetInstanced.tsx`
- `apps/engine/src/ClutterInstanced.tsx`

## Acceptance Criteria

- The shared buffer contract is documented as 8 floats per tile and consumed
  consistently across math, protocol, and engine code
- Resource IDs map from shared tile resource state rather than engine-local
  enums
- Edge masks encode enough information for river and cliff rendering without
  duplicating borders on both adjacent hexes
- `T-E103` can consume the resource slot directly instead of inventing a second
  data path for resource rendering
