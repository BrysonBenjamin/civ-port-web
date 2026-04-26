# ADR-005: Float32Array Buffer Format for GPU Interop
**Date**: 2026-04-26
**Status**: Proposed (v2 expansion) / Accepted (v1 current)

## Context

The portal generates a hex map as a `Record<HexId, Tile>`. The engine's WebGPU
renderer needs to render thousands of tiles as an `instancedMesh`. Passing
individual JavaScript objects per tile would require a draw call per tile — far
too slow.

The solution is a packed `Float32Array` that can be uploaded to the GPU as a
`StorageInstancedBufferAttribute`, readable directly in the TSL vertex shader
without any per-instance JavaScript overhead.

## Decision — v1 (Accepted, implemented)

`generateMapBuffer(width, height, mapData)` in `packages/math/src/bufferMath.ts`
produces a `Float32Array` with **4 floats per tile**:

```
Offset  Field        Type      Notes
──────────────────────────────────────────────────────────────────
+0      q            float32   Axial column coordinate
+1      r            float32   Axial row coordinate
+2      terrainType  float32   Terrain ID (see table below)
+3      visibility   float32   0.0 = unrevealed, 1.0 = fully visible
```

**Terrain ID encoding:**

| ID  | `BaseTerrainType` |
|-----|-------------------|
| 1   | `plains`          |
| 2   | `grassland`       |
| 3   | `tundra`          |
| 4   | `desert`          |
| 5   | `ocean` (default) |
| 6   | `snow`            |

**Iteration pattern** (row-major with offset-q for flat-top hex alignment):

```typescript
for (let row = 0; row < height; row++) {
  const q_offset = Math.floor(row / 2);
  for (let col = -q_offset; col < width - q_offset; col++) {
    buffer[i * 4 + 0] = col;   // q
    buffer[i * 4 + 1] = row;   // r
    buffer[i * 4 + 2] = terrainMap[tile.baseTerrain];
    buffer[i * 4 + 3] = tile.visibility ?? 1.0;
    i++;
  }
}
```

**GPU pipeline:**

```
generateMapBuffer()
  → Float32Array (CPU)
  → StorageInstancedBufferAttribute (Three.js)
  → TileGrid.tsx TSL vertex shader (reads via storage() node)
  → HeightmapCompute.ts WGSL compute shader (reads terrainType for height)
```

The heightmap compute shader (`apps/engine/src/renderer/compute/HeightmapCompute.ts`)
bakes a 256×256 RGBA16float texture from the terrain type IDs, used for
vertex displacement in the TSL material node.

## Proposed — v2 (not yet implemented)

To support GPU-side pathfinding heatmaps and fog-of-war compute shaders,
expand to **6 floats per tile**:

```
Offset  Field        Notes
──────────────────────────────────────────────────────────────
+0      q            Axial column
+1      r            Axial row
+2      terrainType  Same encoding as v1
+3      elevation    Pre-baked height (0.0–1.0), removes need for compute shader
+4      featureType  Numeric encoding for TerrainFeature (woods=1, hills=2, …)
+5      visibility   0.0 = unrevealed, 1.0 = visible
```

**Files requiring coordinated update:**
1. `packages/math/src/bufferMath.ts` — change stride from 4 to 6
2. `apps/engine/src/TileGrid.tsx` — update TSL `storage()` node to read 6 floats
3. `apps/engine/src/renderer/compute/HeightmapCompute.ts` — read elevation from
   buffer instead of computing it (simplifies the shader)

This is a **breaking change** across three files and must be implemented as a
single coordinated PR. The existing v1 buffer format continues to work until
then.
