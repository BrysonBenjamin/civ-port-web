# Map Buffer Specification

This document defines the `Float32Array` format used to transfer hex map data
from the CPU (`@civ/math`) to the engine renderer.

## Current Format (Accepted)

**Source:** `packages/math/src/bufferMath.ts` — `generateMapBuffer()`

**Layout:** 8 floats per tile, total size = `width × height × 8` floats.

```
Float offset (from tile start)  Field         Type      Description
────────────────────────────────────────────────────────────────────
+0                              q             float32   Axial column coordinate
+1                              r             float32   Axial row coordinate
+2                              terrainType   float32   Encoded base terrain ID
+3                              elevation     float32   Pre-baked height in the 0.0–1.0 range
+4                              featureType   float32   Encoded terrain feature ID
+5                              visibility    float32   0.0 = unexplored, 1.0 = fog_of_war, 2.0 = visible
+6                              edgeMask      float32   Packed NE/E/SE edge ownership (`flat`, `river`, `cliff`)
+7                              resourceId    float32   Encoded shared resource ID (0 = none)
```

### Terrain ID Encoding

| ID  | `BaseTerrainType` | Notes |
|-----|-------------------|-------|
| 1   | `plains` | |
| 2   | `grassland` | |
| 3   | `tundra` | |
| 4   | `desert` | |
| 5   | `ocean` | Default for unknown or boundary tiles |
| 6   | `snow` | |
| 7   | `coast` | |
| 8   | `lake` | Inland water created during world seeding |

### Feature ID Encoding

| ID  | `TerrainFeature` |
|-----|------------------|
| 0   | `none` |
| 1   | `woods` |
| 2   | `hills` |
| 3   | `rainforest` |
| 4   | `marsh` |
| 5   | `mountains` |
| 6   | `reef` |
| 7   | `geothermal_fissure` |
| 8   | `floodplains` |
| 9   | `ice` |
| 10  | `oasis` |
| 11  | `volcano` |
| 12  | `volcanic_soil` |

### Elevation Rules

- If the tile already carries an injected `elevation`, the buffer stores that
  value after clamping it into the 0.0–1.0 range.
- Otherwise `generateMapBuffer()` derives a deterministic fallback from
  `baseTerrain + feature`, so the engine contract is always populated.

### Iteration Pattern

Tiles are written row-major with a per-row q-offset to produce the staggered
flat-top hex grid layout:

```typescript
const idx = i * TILE_BUFFER_STRIDE;
buffer[idx + TILE_BUFFER_OFFSETS.q] = q;
buffer[idx + TILE_BUFFER_OFFSETS.r] = r;
buffer[idx + TILE_BUFFER_OFFSETS.terrainType] = encodeTerrainType(tile.baseTerrain);
buffer[idx + TILE_BUFFER_OFFSETS.elevation] = resolveTileElevation(tile.baseTerrain, tile.feature, tile.elevation);
buffer[idx + TILE_BUFFER_OFFSETS.featureType] = encodeFeatureType(tile.feature);
buffer[idx + TILE_BUFFER_OFFSETS.visibility] = tile.visibility ?? 2.0;
buffer[idx + TILE_BUFFER_OFFSETS.edgeMask] = encodeEdgeMask(tile.edges);
buffer[idx + TILE_BUFFER_OFFSETS.resourceId] = encodeResourceType(tile.resource);
```

### GPU Pipeline

```
generateMapBuffer(width, height, mapData)
  ↓
Float32Array (CPU side)
  ↓
new THREE.StorageInstancedBufferAttribute(buffer, 4)
  ↓
storage(bufferAttr, 'vec4', count * 2).element(add(instanceIndex, instanceIndex))
  ↓
TileGrid.tsx reads q/r/terrainType/elevation from the head vec4 chunk and feature/visibility/edge/resource metadata from the tail vec4 chunk
```

The second vec4 chunk (`featureType`, `visibility`, `edgeMask`, `resourceId`)
now feeds the engine's fog-of-war shading path while leaving live GPU room for
river, cliff, and resource-driven rendering.

For rivers and cliffs specifically, `edgeMask` is consumed by the engine's
canonical top-face strip overlay path. See
`docs/architecture/hex-edge-overlay.md`.

## Historical Note

The previous v1 layout was 4 floats per tile:

```
[q, r, terrainType, visibility]
```

That format is superseded by ADR-005 v2 / `T-E007`.
