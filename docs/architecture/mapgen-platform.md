# Map Generation Platform

## Table of Contents

1. [Overview](#overview)
2. [Full Pipeline Diagram](#full-pipeline-diagram)
3. [Package Architecture](#package-architecture)
4. [Feature Buckets](#feature-buckets)
   - [Bucket 1 — Coordinate System & Geometry Foundation](#bucket-1--coordinate-system--geometry-foundation)
   - [Bucket 2 — GPU Buffer Pipeline](#bucket-2--gpu-buffer-pipeline)
   - [Bucket 3 — PRNG & Noise](#bucket-3--prng--noise)
   - [Bucket 4 — Landmass Generation](#bucket-4--landmass-generation)
   - [Bucket 5 — Climate](#bucket-5--climate)
   - [Bucket 6 — Terrain Classification](#bucket-6--terrain-classification)
   - [Bucket 7 — Feature Placement](#bucket-7--feature-placement)
   - [Bucket 8 — Hydrology](#bucket-8--hydrology)
   - [Bucket 9 — Resource Placement](#bucket-9--resource-placement)
   - [Bucket 10 — Engine Rendering (TSL Shader)](#bucket-10--engine-rendering-tsl-shader)
   - [Bucket 11 — Edge Overlays (Rivers & Cliffs)](#bucket-11--edge-overlays-rivers--cliffs)
   - [Bucket 12 — Analysis, Debugging & Spawn Selection](#bucket-12--analysis-debugging--spawn-selection)
5. [WorldgenSettings Parameters](#worldgensettings-parameters)
6. [Rendering vs. Worldgen Gap Table](#rendering-vs-worldgen-gap-table)
7. [Future Development Practices & Reorganization Notes](#future-development-practices--reorganization-notes)
8. [Missing & Incomplete Features](#missing--incomplete-features)

---

## Overview

The map generation platform is a deterministic, seeded pipeline that converts a `WorldgenSettings` object into a fully-encoded `Float32Array` GPU buffer ready for the WebGPU renderer. All worldgen logic lives in `packages/logic/src/worldgen/`. Types are canonical from `packages/types/src/index.ts`. Math and buffer encoding live in `packages/math/src/`. Visual assets (terrain palettes, model paths) live in `packages/assets/src/`. The engine renderer (`apps/engine`) consumes the buffer through TSL shader nodes; the portal hosts the engine in an iframe and drives the worldgen via IPC.

The pipeline is entirely headless and free of browser APIs. It can run in any Node.js or worker context.

---

## Full Pipeline Diagram

```mermaid
flowchart TD
    S([WorldgenSettings\nseed + mapType + params]) --> SEED[Derive substream seeds\nderiveWorldgenSubstreamSeed]

    SEED --> NOISE[Noise fields\nmacro · relief · ridge\nvolcanic · moisture · temperature]
    SEED --> PLATES[Plate tectonics\n3–14 plates, lift fields]

    NOISE --> HEIGHT[Height field\n0.0 – 1.0 per hex]
    PLATES --> HEIGHT

    HEIGHT --> LAND[Landmass pass\nPangaea · Continents\nSmall-Continents · Archipelago]
    LAND --> THRESH[Ocean / Coast / Land\nthreshold classifier]

    THRESH --> CLIMATE[Climate pass\ntemperature · moisture\ncoastal boost]
    THRESH --> SHALLOW[Shallow coast pass\nSHALLOW_COAST_MARGIN = 0.08]

    CLIMATE --> TERRAIN[Terrain classification\nsnow · tundra · desert\ngrassland · plains]
    SHALLOW --> TERRAIN

    TERRAIN --> FEAT[Feature placement\nresolveProvisionalFeature\n13 feature types]
    TERRAIN --> HYDRO

    FEAT --> HYDRO[Hydrology\nrivers · inland lakes\nfloodplains · cliffs]
    HYDRO --> ELEV[Elevation bake\nresolveTileElevation\nfeature deltas applied]

    ELEV --> RES[Resource placement\n43 resource types\ngreedy spacing algorithm]

    RES --> EDGE[Edge mask encoding\nencodeEdgeMask\nNE·E·SE base-4 packed]
    ELEV --> EDGE

    EDGE --> BUF[generateMapBuffer\nFloat32Array\n8 floats × N tiles]

    BUF --> GPU[StorageInstancedBufferAttribute\nTSL storage nodes\nTileGrid.tsx]
    BUF --> OVERLAY[HexEdgeOverlay.tsx\nriver + cliff strip quads]

    GPU --> RENDER([WebGPU Frame])
    OVERLAY --> RENDER
```

*Arrows show data dependency order. The hydrology pass reads from both terrain classification and feature placement (mountain signals). Elevation is baked after features so feature deltas are folded in before buffer encoding.*

---

## Package Architecture

```mermaid
graph LR
    subgraph Packages
        T["@civ/types\npackages/types"]
        M["@civ/math\npackages/math"]
        A["@civ/assets\npackages/assets"]
        L["@civ/logic\npackages/logic\n(worldgen lives here)"]
    end

    subgraph Apps
        P["apps/portal\n(Next.js host)"]
        E["apps/engine\n(WebGPU renderer)"]
    end

    T --> M
    T --> L
    T --> A
    M --> L
    A --> L

    T --> P
    M --> P
    L --> P
    A --> P

    T --> E
    M --> E
    A --> E
```

*`apps/engine` does not import from `@civ/logic` directly — it receives map data via IPC (`@civ/protocol`) or generates a standalone mock. The engine only needs `@civ/math` for buffer layout constants and `@civ/assets` for palette/model lookups.*

---

## Feature Buckets

### Bucket 1 — Coordinate System & Geometry Foundation

Establishes the hex grid geometry that all other passes use for neighbor queries, distance fields, and world-space projection.

**Coordinate system:** flat-top axial (`q`, `r`). `HexId` is the string `"q,r"`; `HexCoordinate` is `{ q: number, r: number }`.

**World projection:**
```
x = 1.5 × q × SIZE
z = √3 × (r + q / 2) × SIZE
```

**Geometry:** `HexPrismGeometry` — 8 rings × 36 slices for the top cap, 6 quad panels per wall side. Constructed once and cached as a singleton in `hexPrismGeometry.ts`.

**Edge ownership:** each tile owns three edges — NE, E, SE — to avoid double-encoding. Neighbor directions are: E, NE, NW, W, SW, SE.

**Exports from `packages/math/src/hexMath.ts`:**

| Function | Purpose |
|---|---|
| `hexKey` / `parseHexKey` | `HexCoordinate ↔ HexId` conversion |
| `hexDistance` | Chebyshev distance in axial space |
| `hexNeighbours` | 6-neighbor array |
| `isAdjacent` | Boolean neighbor check |
| `hexRing` | Ring of hexes at radius N |
| `hexPath` | A* path between two hexes |
| `axialToWorld` / `worldToAxial` | Coordinate space conversion |
| `getHexVertices` | 6 corner vertices of a hex |
| `getOwnedEdgeVertices` | Corner pairs for NE/E/SE owned edges |
| `buildNearestCoastDistanceField` | BFS distance-to-water per land tile |
| `areHexesSeparatedByRiver` | River edge lookup |
| `areHexesSeparatedByCliff` | Cliff edge lookup |
| `getSharedEdgeType` | Returns edge classification for any two neighbors |

---

### Bucket 2 — GPU Buffer Pipeline

Encodes the full map into a `Float32Array` that the engine uploads to GPU memory via `StorageInstancedBufferAttribute`.

**Constant:** `TILE_BUFFER_STRIDE = 8`

**Layout per tile:**

| Offset | Field | Range / Encoding |
|---|---|---|
| +0 | `q` | Axial column coordinate |
| +1 | `r` | Axial row coordinate |
| +2 | `terrainType` | Integer ID 1–8 (see terrain table) |
| +3 | `elevation` | 0.0–1.0, pre-baked with feature deltas |
| +4 | `featureType` | Integer ID 0–12 |
| +5 | `visibility` | 0=unexplored, 1=fog_of_war, 2=visible |
| +6 | `edgeMask` | Base-4 packed NE/E/SE edge types |
| +7 | `resourceId` | 0=none, 1–43 |

**EdgeMask encoding:** each of the three owned edges encodes as 0=flat, 1=river, 2=cliff.

```
edgeMask = (NE_type × 1) + (E_type × 4) + (SE_type × 16)
```

Decoding edge at index `i`: `Math.floor(mask / 4^i) % 4`

**TSL read pattern in shader:**

```
head vec4 → [q, r, terrainType, elevation]   (offset 0–3)
tail vec4 → [featureType, visibility, edgeMask, resourceId]  (offset 4–7)
```

Both reads use `storage()` nodes against the `StorageInstancedBufferAttribute`.

**Encoding functions (all in `packages/math/src/bufferMath.ts`):**

| Function | Role |
|---|---|
| `generateMapBuffer()` | Main entry: iterates tiles, calls all encoders, returns `Float32Array` |
| `encodeTerrainType` | `BaseTerrainType` enum → float ID |
| `encodeFeatureType` | `FeatureType` enum → float ID |
| `encodeEdgeMask` | NE/E/SE edge types → packed float |
| `encodeResourceType` | Resource enum → float ID |
| `resolveTileElevation` | Base height + feature delta → clamped float |

---

### Bucket 3 — PRNG & Noise

All randomness is deterministic. `Math.random()` is forbidden inside `packages/logic` and `packages/math`.

**PRNG:** Mulberry32. Each worldgen subpass derives its seed via:

```typescript
deriveWorldgenSubstreamSeed(baseSeed: number, label: string, ordinal: number): number
```

Each label has a hardcoded hash constant to ensure independence between substreams.

**Substream labels:**

| Label | Used by |
|---|---|
| `"landmass:macro"` | Macro continent shape noise |
| `"landmass:relief"` | Relief / mountain ridge noise |
| `"landmass:volcanic"` | Volcanic signal noise |
| `"climate:moisture"` | Moisture field |
| `"climate:temperature"` | (implicit via latitude + jitter) |
| `"hydrology:river"` | River source selection + path wander |
| `"hydrology:lakes"` | Inland lake placement |
| `"hydrology:floodplains"` | Floodplain noise threshold |

**Noise API (`packages/math/src/noise.ts`):**

| Export | Signature |
|---|---|
| `createMulberry32` | `(seed) => () => number` |
| `createPerlinNoise2D` | `(seed) => (x, y) => number` |
| `fractalNoise2D` | `(noise, x, y, options) => number` |

**Per-noise fractal configuration:**

| Name | Octaves | Frequency | Lacunarity | Gain |
|---|---|---|---|---|
| macro | 4 | 0.065 | 2.10 | 0.56 |
| relief | 4 | 0.120 | 2.15 | 0.56 |
| ridge | 3 | 0.090 | 2.08 | 0.54 |
| volcanic | 3 | 0.160 | 2.20 | 0.52 |
| moisture | 4 | 0.100 | 2.05 | 0.58 |

---

### Bucket 4 — Landmass Generation

Converts raw noise fields and tectonic data into a continuous height field (0.0–1.0).

**Map types:**

| Type | Generation strategy |
|---|---|
| `pangaea` | Radial falloff from map center |
| `continents` | Plate tectonics, 6–14 plates |
| `small-continents` | Plates + scatter noise |
| `archipelago` | Scatter noise, no tectonic pressure |

**Thresholds:** ocean < 0.36; coast band 0.36–0.43; land ≥ 0.43.

**Plate tectonics:** 3–14 plates (count scales with `tectonicPlateDensity`, range 0.45–2.5). Each plate stores `{ x, y, radiusX, radiusY, lift }`. `tectonicPressure` at a hex is derived from uplift contributed by the nearest and second-nearest plates.

**Derived signals:**

- `mountainSignal` — combination of relief noise + tectonic pressure
- `volcanicSignal` — dedicated volcanic noise field

**Zone blending (`blend.ts`):** supports gradient, band, diagonal, quadrant, and radial mask types. Weights between zones are interpolated via smoothstep.

---

### Bucket 5 — Climate

Climate is computed per-tile after land/ocean classification.

**Temperature:**

```
base = 1.0 - latitude
shaped = base ^ (1 / equatorThickness)          // equatorThickness: 0.55–2.2
altitude_penalty = -0.18 × max(mountainSignal - 0.65, 0)
final = shaped + altitude_penalty ± 0.09 noise jitter
```

**Moisture:**

```
base = fractalNoise2D(moistureNoise, offset_x, offset_y)
coastal_boost = +0.08 × waterNeighborCount       // applyCoastalMoisture()
```

The coastal boost is applied as a separate pass after the initial noise field is computed, so land tiles adjacent to water receive a reliable moisture uplift regardless of noise value.

---

### Bucket 6 — Terrain Classification

Classifies each tile into one of 8 base terrain types using height, temperature, and moisture.

**Classification rules (land tiles only; ocean/coast determined by height threshold):**

| Condition | Terrain |
|---|---|
| height < 0.36 | ocean |
| 0.36 ≤ height < 0.43 | coast (shallow water) |
| temp < 0.12 | snow |
| temp < 0.28 | tundra |
| temp > 0.58 AND moisture < 0.22 | desert |
| moisture > 0.50 | grassland |
| else | plains |

**Shallow coast pass (`coastal.ts`):** any deep ocean tile adjacent to at least one land tile is reclassified to coast. `SHALLOW_COAST_MARGIN = 0.08` controls band width.

---

### Bucket 7 — Feature Placement

Places one of 13 feature types onto each tile. The main function is `resolveProvisionalFeature()`.

**Feature type IDs:**

| ID | Feature | ID | Feature |
|---|---|---|---|
| 0 | none | 7 | geothermal_fissure |
| 1 | woods | 8 | floodplains |
| 2 | hills | 9 | ice |
| 3 | rainforest | 10 | oasis |
| 4 | marsh | 11 | volcano |
| 5 | mountains | 12 | volcanic_soil |
| 6 | reef | | |

**Placement decision tree:**

```mermaid
flowchart TD
    A{ocean tile?} -->|yes| B{temp < 0.12?}
    B -->|yes| ICE[ice]
    B -->|no| NONE0[none]

    A -->|no| C{coast tile?}
    C -->|yes| D{temp < 0.14?}
    D -->|yes| ICE2[ice]
    D -->|no| E{temp > 0.58\nAND moisture > 0.62?}
    E -->|yes| REEF[reef]
    E -->|no| NONE1[none]

    C -->|no land| F{mountainSignal > 0.85?}
    F -->|yes| G{volcanicSignal > 0.93?}
    G -->|yes| VOLC[volcano]
    G -->|no| MOUNT[mountains]

    F -->|no| H{tectonicPressure > 0.74\nAND volcanicSignal > 0.72?}
    H -->|yes| GEO[geothermal_fissure]
    H -->|no| I{mountainSignal > 0.65?}
    I -->|yes| HILLS[hills]
    I -->|no| J{grassland AND\nmoisture > 0.82?}
    J -->|yes| MARSH[marsh]
    J -->|no| K{temp + moisture >\nrainforestThreshold?}
    K -->|yes| RAIN[rainforest]
    K -->|no| L{woods noise threshold?}
    L -->|yes| WOODS[woods]
    L -->|no| NONE2[none]
```

**`rainforestDensity`** (0.35–1.85) now controls general rainforest permissiveness by lowering the baseline heat and moisture thresholds.

**`tropicalRainforestBias`** (0–2) adds an extra rainforest preference inside hot tropical bands, letting mapgen favor rainforest over woods or marsh without globally raising rainforest prevalence.

**Elevation deltas** folded in during `resolveTileElevation`:

| Feature | Elevation delta |
|---|---|
| hills | +0.18 |
| mountains | +0.42 |
| volcano | +0.46 |
| geothermal_fissure | +0.12 |
| volcanic_soil | +0.08 |
| rainforest | +0.05 |
| woods | +0.03 |
| reef | +0.02 |
| floodplains | -0.04 |
| marsh | -0.08 |

> **Note:** `oasis` and `volcanic_soil` have elevation deltas defined but are not generated in the main placement pass.

---

### Bucket 8 — Hydrology

Three distinct hydrology passes run after terrain and feature classification.

**Rivers:**

- Sources: hex vertices where ≥ 3 neighbors are land, inland distance ≥ 3–4, rainfall score ≥ 0.62–0.66
- Rainfall score: `moisture + (orographicLift × 0.42) + (tectonicSignal × 0.08)`
- Path algorithm: gradient-descent walk; each candidate edge scored by elevation drop, water-distance delta, turn penalty, confluence bonus, outlet bonus, and small random wander
- Termination: ocean tile, another river (confluence), outlet, or lake
- Minimum path length: 3–5 edges
- Total river count scales with `riverDensity` (0.2–3.0)
- Result: per-edge `river` flags, consumed by `encodeEdgeMask`

**Inland lakes (`seedInlandLakes`):**

- Identified via flat-basin noise field
- 1–5 lakes per map; each expands 1–2 hex radius
- Count/size scaled by `inlandLakeDensity` (0.3–2.2) and `inlandLakeVariation` (0–1.8)
- Lake tiles become a distinct terrain type (terrain ID = lake)

**Floodplains (`resolveFloodplainHexes`):**

- Eligible: river-adjacent plains, grassland, or desert tiles
- Noise threshold varies by biome: 0.35 for desert, 0.43 for plains
- Downstream-biased placement; a smoothing pass reduces isolated single-tile floodplains
- Sets `featureType = floodplains` (ID 8)

**Cliffs (`applyCliffEdges`):**

- Land-to-land shared edges where `elevation delta ≥ 0.18` OR `mountainSignal delta ≥ 0.22`
- Sets cliff flag on the owning tile's NE/E/SE edge slot
- Result: per-edge `cliff` flags, consumed by `encodeEdgeMask`

---

### Bucket 9 — Resource Placement

Places one of 43 resource types on eligible tiles using a scored greedy algorithm.

**Resource categories and target densities (% of eligible tiles):**

| Category | Count | Target density |
|---|---|---|
| Bonus | 11 | ~12% of land/coast |
| Luxury | 25 | ~6% of land/coast |
| Strategic | 7 | ~5% of land/coast |

**Algorithm:**

1. Generate candidate list per resource type filtered by terrain/feature/climate eligibility
2. Score each candidate with noise jitter
3. Sort globally: strategic → luxury → bonus
4. Greedy placement with minimum hex spacing (1–2 hex radius per category)

**Placement examples by terrain:**

| Terrain / Feature | Resources |
|---|---|
| coast | fish, crabs, pearls |
| hills | stone, copper, iron |
| rainforest | bananas, cocoa, spices |
| desert | gypsum, oil |
| plains / grassland | wheat, cattle, horses |

Resource IDs 1–43 are encoded in buffer offset +7. ID 0 = none.

> **Note:** The shader currently neutralizes `resourceId` to 0 — it is wired through the buffer but not rendered. See [Rendering vs. Worldgen Gap Table](#rendering-vs-worldgen-gap-table).

---

### Bucket 10 — Engine Rendering (TSL Shader)

All terrain shading is written as Three.js Shader Language (TSL) node graphs in `apps/engine/src/TileGrid.tsx`. No GLSL is used. TSL imports come from `three/tsl` (`storage`, `instanceIndex`, `color`, `select`, etc.).

**Terrain base materials:**

| Terrain ID | Base style | Brightness range | Notes |
|---|---|---|---|
| 1 plains | noise variation | 0.90–1.07 | 18% dirt patch overlay |
| 2 grassland | noise variation | 0.86–1.12 | 20% dirt patch overlay |
| 3 tundra | noise variation | 0.92–1.06 | |
| 4 desert | dune noise + duneTint | 0.88–1.14 | Dune tint blend |
| 5 ocean | animated ripple | 0.36–0.88 | metalness 0.68–0.84 |
| 6 snow | brightness | 0.95–1.04 | roughness 0.62 |
| 7 coast | transitional water | — | White highlight at 42–84% ripple cycle |
| 8 lake | teal tint, inland ripple | 0.38–0.90 | |

**Feature overlays (implemented):**

| Feature | Visual approach |
|---|---|
| hills (2) | Fractal displacement (coarse 3-oct freq 0.72 + fine 2-oct freq 1.512, 78%/22% blend); valley→summit color ramp per biome; directional NdotL shading |
| marsh (4) | Color override to `marshTint` (0.37, 0.40, 0.25); wetness noise; roughness 34–52% |
| mountains (5) | Displacement ≥ 0.75 elevation; peak color per biome; rock/stone/ice tint |
| floodplains (8) | `siltTint` (0.71, 0.62, 0.38) + `wetTint` (0.47, 0.45, 0.26); ribbon noise; roughness 48–66% |
| volcano (11) | Treated identically to mountains — no distinct lava or smoke visual |

**Hill lighting model (ADR-013):**

- Local-space NdotL against `fauxSunDir = normalize(-0.62, 0.45, 0.64)`
- `directionalTint`: shadow cool (0.74, 0.80, 0.94) → sun warm (1.06, 1.02, 0.94)
- `hillShadeScalar`: `mix(0.82, 1.12, hillSunLitMask)` applied on top cap geometry only

**PBR parameters:**

| Surface | Roughness | Metalness |
|---|---|---|
| Land (general) | 0.62–0.88 | 0.02 |
| Water (ocean/coast/lake) | — | 0.68–0.84 |

**Visibility states:**

| Value | Visual |
|---|---|
| 0 unexplored | Parchment color (0.843, 0.769, 0.627), desaturated brown fog |
| 1 fog_of_war | Fogged static terrain, cloud noise threshold |
| 2 visible | Full animated colors |

---

### Bucket 11 — Edge Overlays (Rivers & Cliffs)

Rendered by `apps/engine/src/HexEdgeOverlay.tsx` as a separate mesh layer above the tile geometry. Canonical approach documented in `docs/architecture/hex-edge-overlay.md`.

**Geometry:** top-face strip quads. Each edge is a corner-pair segment. The outer edge follows the hex boundary; the inner edge is inset by a depth constant:

| Edge type | Inset depth |
|---|---|
| river | 0.12 |
| cliff | 0.17 |

**Colors:**

| Type | State | Color | Emissive | Opacity |
|---|---|---|---|---|
| river | visible | #4ea4eb | #10304f | 0.96 |
| cliff | visible | #d0a178 | #4d3527 | 0.96 |
| river | fog_of_war | desaturated | — | reduced |
| cliff | fog_of_war | desaturated | — | reduced |
| either | unexplored | hidden | — | 0 |

**Edge surface lift:** edge quads are lifted above the tile surface using the tile's elevation:

| Tile feature | Lift formula |
|---|---|
| mountains | `elevation × 1.18 × 0.22` |
| hills | `elevation × 0.22` |

---

### Bucket 12 — Analysis, Debugging & Spawn Selection

**`analysis.ts` / `buildWorldgenAnalysis()`**

Produces per-tile `WorldgenDebugTile` objects containing raw intermediate values: height field sample, mountainSignal, tectonicPressure, volcanicSignal, river metadata, temperature, and moisture. Used by debug overlay IPC messages and inspector surfaces.

**`spawn.ts` — civilization start position scoring**

Owns the active spawn-analysis contract separately from passive debug export. `GeneratedWorldSnapshot` now carries `spawnScores` and `spawnRecommendations`, both produced from `spawn.ts` helpers. Scoring factors:

| Factor | Weight / rule |
|---|---|
| land neighbor count | proximity bonus |
| nearby resource count | direct bonus |
| river adjacency | +0.35 |
| fertility band (temp ~0.54 optimal) | 0.38 weight |
| moisture band (moisture ~0.54 optimal) | 0.28 weight |
| feature penalties | mountains, ice penalized |

**IPC debug integration:**

- `WORLDGEN_PREVIEW` message: portal → engine; carries `overlayLayerId` and stage markers for mid-pipeline debug snapshots
- Debug URL params active in engine: `?lightdebug`, `?terraingrid`, `?splines`

---

## WorldgenSettings Parameters

| Parameter | Type | Range | Effect |
|---|---|---|---|
| `seed` | number | 0–2³¹ | Base RNG seed; fully determines output |
| `mapType` | enum | pangaea / continents / small-continents / archipelago | Landmass generation strategy |
| `mapSize` | int | — | Tile count (sets grid dimensions) |
| `isWrapped` | bool | — | Whether east/west edges connect |
| `riverDensity` | float | 0.2–3.0 | River source count scalar |
| `rainforestDensity` | float | 0.35–1.85 | General rainforest heat/moisture permissiveness |
| `tropicalRainforestBias` | float | 0–2 | Extra rainforest preference in hot tropical bands |
| `tectonicPlateDensity` | float | 0.45–2.5 | Plate count scalar |
| `inlandLakeDensity` | float | 0.3–2.2 | Lake count scalar |
| `inlandLakeVariation` | float | 0–1.8 | Lake size variation |
| `equatorThickness` | float | 0.55–2.2 | Temperature distribution spread |
| `mountainUpliftFalloff` | float | 0.8–3.5 | How sharply tectonic uplift decays |

---

## Rendering vs. Worldgen Gap Table

### Feature Types

| ID | Feature | Generated | Buffer-encoded | Rendered distinctly | Notes |
|---|---|:---:|:---:|:---:|---|
| 0 | none | — | — | — | Default state |
| 1 | woods | Yes | Yes | No | Shader ignores featureType=1; no 3D model placed |
| 2 | hills | Yes | Yes | Yes | Full fractal displacement + biome ramp |
| 3 | rainforest | Yes | Yes | No | Shader ignores featureType=3 |
| 4 | marsh | Yes | Yes | Yes | marshTint + wetness noise |
| 5 | mountains | Yes | Yes | Yes | Displacement + rock/ice tint |
| 6 | reef | Yes | Yes | No | Shader ignores featureType=6 |
| 7 | geothermal_fissure | Yes | Yes | No | Shader ignores featureType=7 |
| 8 | floodplains | Yes | Yes | Yes | siltTint + ribbon noise |
| 9 | ice | Yes | Yes | No | Shader ignores featureType=9; uses terrain color only |
| 10 | oasis | Partial | Yes | No | Not in main placement pass; shader ignores |
| 11 | volcano | Yes | Yes | Partial | Rendered as mountain; no lava/smoke/ash |
| 12 | volcanic_soil | No | Yes (encoding exists) | No | Never generated; never rendered |

### Resource Types

All 43 resource IDs (1–43) are fully defined in `packages/types`, generated by the resource placement pass, and encoded in buffer offset +7. The engine shader neutralizes `resourceId` to 0 before any branch — no resource is rendered distinctly.

| Category | IDs | Generated | Buffer-encoded | Rendered | Notes |
|---|---|:---:|:---:|:---:|---|
| Bonus (11 types) | 1–11 | Yes | Yes | No | Wire exists; shader zeroes the value |
| Luxury (25 types) | 12–36 | Yes | Yes | No | Same as above |
| Strategic (7 types) | 37–43 | Yes | Yes | No | Same as above |

---

## Future Development Practices & Reorganization Notes

### 1. Extract substream labels into a const enum

Substream labels (`"landmass:macro"`, `"hydrology:river"`, etc.) are currently scattered as magic strings across multiple files in `packages/logic/src/worldgen/`. They should be collected into an exported `WorldgenSubstream` const enum in a single module (e.g., `worldgen/substreams.ts`), with the hash constant co-located. This prevents typo-based seed divergence and makes the full substream inventory discoverable.

### 2. Split `packages/math` into coordinate-math and mapgen

`packages/math` currently serves two distinct consumer groups:

- The **engine** needs hex coordinate transforms, world projection, and buffer layout constants.
- The **worldgen** pipeline needs noise generation, fractal configuration, and buffer encoding.

These concerns should be split into `packages/math` (hex geometry, coordinate conversion, `HexPrismGeometry`) and `packages/mapgen` (noise, `fractalNoise2D`, `generateMapBuffer`, encoding functions). The engine would then depend only on `packages/math`; worldgen would depend on both. This prevents the engine bundle from carrying noise code it never executes.

### 3. Formalize pipeline passes as a typed interface

Each worldgen pass (landmass, climate, feature placement, hydrology, resources) currently has an implicit input/output contract. Formalizing this as a typed `WorldgenPass<Input, Output>` interface enables:

- Unit testing each pass in isolation without running the full pipeline
- Ordering guarantees (a pass can declare its dependencies)
- Easy insertion of new passes without modifying `generateMapBuffer` internals directly

### 4. Resource rendering: instanced icon layer

The `resourceId` channel is fully wired from worldgen through the buffer to the shader. Unlocking resource rendering requires a separate instanced icon or color-overlay pass — not changes to the tile shader itself. A `ResourceIconManager.tsx` (analogous to a `UnitManager`) should read `resourceId` from the buffer and place instanced sprites or meshes at the correct world positions.

### 5. Feature model placement via `FeatureModelManager`

Assets exist for feature models (forest-tree, mountain, palm-tree). A `FeatureModelManager.tsx` should read `featureType` from the buffer and place instanced models at qualifying tile positions, independent of the tile shader. This is the same architectural pattern as unit rendering — it should not duplicate buffer parsing logic already present in the shader.

### 6. Clarify SplineManager scope

`SplineManager` is a supplementary debug visualization for river paths as spline curves. Canonical river rendering is handled by `HexEdgeOverlay.tsx`. `SplineManager` should be clearly marked as debug-only (gated behind a URL param or a dev-mode flag) or removed. Its presence alongside `HexEdgeOverlay` implies two competing river rendering approaches, which is misleading.

### 7. Separate spawn scoring from debug visualization

This cleanup is now in place: `analysis.ts` owns passive `WorldgenDebugTile` export, while `spawn.ts` owns the authoritative spawn-analysis surface (`spawnScores`, `spawnRecommendations`, and assignment selection). Inspector UIs request spawn information intentionally instead of reading a `spawnScore` field from every debug tile.

---

## Missing & Incomplete Features

### Worldgen Gaps

| Gap | What exists | What's needed |
|---|---|---|
| **oasis** | Feature ID 10 defined in types; encoding and elevation delta specified | Add placement rule to `resolveProvisionalFeature()`: desert tiles, low elevation, high moisture from underground noise; integrate into main pass |
| **volcanic_soil** | Feature ID 12 defined in types; elevation delta specified | Generate as a secondary ring around volcano tiles after feature placement; currently never emitted |
| **volcano secondary effects** | Volcano tile placed as mountains-variant | Lava flow edges (dedicated edge type), ash tiles in prevailing wind direction, automatic `volcanic_soil` ring placement — none implemented |
| **geothermal_fissure adjacent effects** | Tile placed correctly | Spec calls for fertility/yield bonuses on neighboring tiles; no adjacent-tile effect pass exists |
| **cliff shaping** | Cliff edges placed by elevation delta | Cliff placement could use a smoothing pass to avoid isolated single-edge cliffs on otherwise flat terrain |

### Rendering Gaps

| Gap | What exists | What's needed |
|---|---|---|
| **woods (1)** | Generated, encoded; forest-tree asset exists | `FeatureModelManager` instanced tree mesh; shader could also add canopy color tint on top cap |
| **rainforest (3)** | Generated, encoded; palm-tree asset exists | `FeatureModelManager` instanced palm/canopy mesh; dense green tint on top cap |
| **reef (6)** | Generated, encoded | Underwater geometry or color overlay on coast tiles; animated refraction node |
| **geothermal_fissure (7)** | Generated, encoded | Fissure crack geometry or emissive glow node on top cap |
| **ice (9)** | Generated, encoded | Currently inherits ocean/coast base color; needs distinct bright-white cap with high roughness, distinct from snow terrain |
| **oasis (10)** | Not generated; encoding exists | Requires worldgen fix first, then a small water-pool geometry + palm model |
| **volcanic_soil (12)** | Not generated; encoding exists | Requires worldgen fix first, then dark ashy color ramp on top cap |
| **volcano (11) — lava/smoke** | Volcano placed as mountain visually | Distinct emissive lava channel noise + optional particle system for smoke; significant shader work |
| **all 43 resource types** | Generated, encoded, buffer wired | `ResourceIconManager.tsx` instanced sprite layer; shader neutralization must be removed |
| **3D feature models** | Assets exist for forest-tree, mountain, palm-tree | `FeatureModelManager.tsx` not implemented; no instanced model placement layer exists |

---

*Document created: 2026-05-16. Source of truth for all signal values, thresholds, and IDs is `packages/logic/src/worldgen/` and `packages/math/src/bufferMath.ts`. This document tracks design intent; verify implementation details against source before acting.*
