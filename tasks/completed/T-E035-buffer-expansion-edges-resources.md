---
id: T-E035
domain: engine
title: Expand the tile buffer to carry edge masks and resource IDs
status: done
priority: high
completed_date: 2026-05-06
adr_impact: [ADR-003, ADR-005, ADR-006, ADR-007]
linked_debt: []
linked_adr: [ADR-003, ADR-005, ADR-006, ADR-007]
created: 2026-05-05
updated: 2026-05-06
---

# T-E035: Buffer Expansion II

Widened the shared GPU tile payload so the renderer can consume river / cliff
edge metadata and coordinate-level resource IDs without reaching back into ad
hoc map objects.

## Result

- Expanded the shared tile stride to the 8-float contract
  `[q, r, terrainType, elevation, featureType, visibility, edgeMask, resourceId]`
- Added stable edge-mask and resource-ID encoding in `@civ/math`
- Updated protocol-facing validation to dry-run `generateMapBuffer()` against
  the widened payload
- Updated the engine terrain path to read the head `vec4` chunk for placement /
  elevation and the tail `vec4` chunk for feature, visibility, edge, and
  resource metadata
- Documented the widened buffer contract in engine-facing guidance and
  architecture docs

## Verification

- Buffer packing and decoding coverage lives in
  `packages/logic/tests/terrainValidation.test.ts`
- Engine `TileGrid.tsx` reads `edgeMask` and `resourceId` from the widened tail
  metadata chunk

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
