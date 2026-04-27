# Map Buffer Specification

This document defines the `Float32Array` format used to transfer hex map data
from the CPU (portal / `@civ/math`) to the GPU (engine WebGPU renderer).

## v1 — Current Format (Accepted)

**Source:** `packages/math/src/bufferMath.ts` — `generateMapBuffer()`

**Layout:** 4 floats per tile, total size = `width × height × 4` floats.

```
Byte offset (from tile start)  Field         Type      Description
────────────────────────────────────────────────────────────────────
+0  (float index i*4 + 0)      q             float32   Axial column coordinate
+1  (float index i*4 + 1)      r             float32   Axial row coordinate
+2  (float index i*4 + 2)      terrainType   float32   Terrain ID (see table below)
+3  (float index i*4 + 3)      visibility    float32   0.0 = unrevealed, 1.0 = visible
```

### Terrain ID Encoding

| ID  | `BaseTerrainType` | Notes |
|-----|-------------------|-------|
| 1   | `plains`          | |
| 2   | `grassland`       | |
| 3   | `tundra`          | |
| 4   | `desert`          | |
| 5   | `ocean`           | Default for unknown or boundary tiles |
| 6   | `snow`            | |

### Iteration Pattern

Tiles are written row-major with a per-row q-offset to produce the staggered
flat-top hex grid layout:

```typescript
let i = 0;
for (let row = 0; row < height; row++) {
  const q_offset = Math.floor(row / 2);
  for (let col = -q_offset; col < width - q_offset; col++) {
    const q = col;
    const r = row;
    buffer[i * 4 + 0] = q;
    buffer[i * 4 + 1] = r;
    buffer[i * 4 + 2] = terrainMap[tile.baseTerrain] ?? 5;
    buffer[i * 4 + 3] = tile.visibility ?? 1.0;
    i++;
  }
}
```

### GPU Pipeline

```
generateMapBuffer(width, height, mapData)
  ↓
Float32Array (CPU side)
  ↓
new THREE.StorageInstancedBufferAttribute(buffer, 4)
  ↓ bound to instancedMesh in TileGrid.tsx
storage(bufferAttr, 'vec4', count).element(instanceIndex)
  ↓ TSL node reads q/r/terrainType/visibility per instance
  ├─► Position: x = 1.5*q*SIZE, z = √3*(r + q/2)*SIZE
  ├─► Height displacement: samples heightmapTexture(uv)
  └─► Colour: select(equal(typeIdNode, 1.0), plainsColor, …)

createTerrainDataTexture(buffer, width, height)
  ↓ encodes terrainType → Uint8Array (.r channel) + visibility (.a channel)
  ↓ as 256×256 DataTexture
HeightmapCompute.ts (WGSL compute shader)
  ↓ bakes 256×256 RGBA16float heightmap texture
  ↓ TERRAIN_BAKE_RESOLUTION = 256
  ↓ output: .r channel = height value
TileGrid.tsx: texture(heightmapTexture, uv).r
  ↓ applied as vertex Y displacement × HexConstants.ELEV_SCALE (1.5)
```

### Key Constants

| Constant | Value | Location |
|----------|-------|----------|
| `HexConstants.SIZE` | `1.0` | `apps/engine/src/constants.ts` |
| `HexConstants.ELEV_SCALE` | `1.5` | `apps/engine/src/constants.ts` |
| `HexConstants.PLATEAU_FRACTION` | `0.7` | `apps/engine/src/constants.ts` |
| `TERRAIN_BAKE_RESOLUTION` | `256` | `apps/engine/src/renderer/compute/HeightmapCompute.ts` |

---

## v2 — Proposed Expansion (not yet implemented)

See [ADR-005](../adr/ADR-005-float32array-buffer-format.md) for rationale and
the coordinated change list.

**Proposed layout:** 6 floats per tile.

```
Offset  Field        Description
──────────────────────────────────────────────────────────────
+0      q            Axial column
+1      r            Axial row
+2      terrainType  Same ID encoding as v1
+3      elevation    Pre-baked height (0.0–1.0); eliminates HeightmapCompute
+4      featureType  TerrainFeature encoding (none=0, woods=1, hills=2, …)
+5      visibility   0.0 = unrevealed, 1.0 = visible
```

**Files requiring coordinated update (must be one PR):**
1. `packages/math/src/bufferMath.ts` — change stride from 4 to 6, add elevation/feature encoding
2. `apps/engine/src/TileGrid.tsx` — update `StorageInstancedBufferAttribute` stride and TSL
   `storage(bufferAttr, 'vec4', count)` to `'vec4'` × 2 or `'vec3'` depending on layout
3. `apps/engine/src/renderer/compute/HeightmapCompute.ts` — can be simplified or removed
   once elevation is pre-baked into the buffer
