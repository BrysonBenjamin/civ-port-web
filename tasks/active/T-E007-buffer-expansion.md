---
id: T-E007
domain: engine
title: Implement ADR-005 buffer expansion — 4 to 6 floats per tile
status: blocked
priority: high
depends_on: []
blocks: [T-L008]
claimed_by: null
linked_debt: []
linked_adr: [ADR-005]
created: 2026-04-27
updated: 2026-04-28
---

# T-E007: ADR-005 Buffer Expansion (4→6 floats/tile)

Expand the GPU tile buffer from 4 floats/tile to 6 floats/tile by adding `elevation` and `featureType` fields, enabling GPU-side pathfinding and fog-of-war compute.

## Blocked By

This task must ship as a single coordinated PR — partial updates break the engine render. Do not start unless all three files can be updated atomically.

## Three Files to Update (must be coordinated)

1. **`packages/math/src/bufferMath.ts`** — change stride from 4 to 6; add `elevation` and `featureType` to `generateMapBuffer()` output
2. **`apps/engine/src/TileGrid.tsx`** — update TSL `storage()` node to read 6 floats per instance
3. **`apps/engine/src/renderer/compute/HeightmapCompute.ts`** — read `elevation` from the new buffer offset (+3) instead of computing it independently

## New Buffer Layout (ADR-005 v2)

```
Offset  Field        Type      Notes
+0      q            float32   Axial column coordinate
+1      r            float32   Axial row coordinate
+2      terrainType  float32   Terrain ID (unchanged)
+3      elevation    float32   Pre-baked height 0.0–1.0
+4      featureType  float32   TerrainFeature numeric encoding
+5      visibility   float32   0.0 = unrevealed, 1.0 = visible
```

## Acceptance Criteria

- All three files updated in a single PR
- Engine renders correctly at 64×64 with the new stride
- `generateMapBuffer()` produces correct byte offsets for all 6 fields
- Existing engine visual output unchanged (elevation/featureType just added, not changed)
- T-L008 (visibilitySystem) unblocked after merge

## Notes

After this ships, update ADR-005 status from "Proposed" to "Accepted" in `docs/adr/README.md` and the ADR file itself.
