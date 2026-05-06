# ADR-005: Float32Array Buffer Format for GPU Interop
**Date**: 2026-04-26
**Status**: Accepted

## Context

The portal generates a hex map as a `Record<HexId, Tile>`. The engine renderer
needs to draw thousands of tiles efficiently, which makes object-per-tile
render paths too expensive and too chatty across the portal/engine boundary.

The shared contract is a packed `Float32Array` built in `@civ/math` and read in
the engine through `StorageInstancedBufferAttribute` + TSL `storage()` nodes.
That contract also needs enough room to carry future GPU-oriented metadata such
as per-tile visibility, terrain features, pre-baked elevation, owned edge data,
and resource IDs.

## Decision

`generateMapBuffer(width, height, mapData)` in `packages/math/src/bufferMath.ts`
produces a `Float32Array` with **8 floats per tile**:

```
Offset  Field        Type      Notes
──────────────────────────────────────────────────────────────────
+0      q            float32   Axial column coordinate
+1      r            float32   Axial row coordinate
+2      terrainType  float32   Base terrain ID
+3      elevation    float32   Pre-baked height in the 0.0–1.0 range
+4      featureType  float32   TerrainFeature numeric encoding
+5      visibility   float32   0.0 = unexplored, 1.0 = fog_of_war, 2.0 = visible
+6      edgeMask     float32   Packed NE/E/SE edge ownership (`flat`, `river`, `cliff`)
+7      resourceId   float32   Shared ResourceType numeric encoding (0 = none)
```

### Terrain ID Encoding

| ID  | `BaseTerrainType` |
|-----|-------------------|
| 1   | `plains` |
| 2   | `grassland` |
| 3   | `tundra` |
| 4   | `desert` |
| 5   | `ocean` |
| 6   | `snow` |
| 7   | `coast` |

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

- If the incoming tile already carries an injected `elevation`, clamp and store it.
- Otherwise derive a deterministic fallback from `baseTerrain + feature`, so the
  buffer is always populated without widening the shared `Tile` type yet.

### Iteration Pattern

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
generateMapBuffer()
  → Float32Array (CPU)
  → StorageInstancedBufferAttribute(buffer, 4)
  → TileGrid.tsx TSL storage() reads paired vec4 chunks per tile
```

The current renderer reads the head chunk (`q`, `r`, `terrainType`,
`elevation`) for placement and elevation shaping, while the tail chunk
(`featureType`, `visibility`, `edgeMask`, `resourceId`) powers fog-of-war
shading and keeps river / cliff / resource metadata on the live GPU contract.

## Consequences

**Easier:**
- The engine/math contract now has stable slots for elevation, feature, visibility, edge ownership, and resource metadata.
- `T-L008` is unblocked because visibility now lives in a dedicated buffer slot and reaches the renderer without reshaping IPC payloads.
- Future GPU features can consume shared encodings without widening the render IPC again.

**Harder:**
- The buffer contract remains a coordinated breaking change: producers, consumers, and docs must move together.
- Elevation is currently derived in `@civ/math` unless the portal injects a value, so authored elevation data is still a follow-up concern.

The older 4-float layout (`[q, r, terrainType, visibility]`) is superseded.
