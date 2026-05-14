---
id: T-L112
domain: logic
title: Sectional blend architecture with multi-zone and extended shape support
status: done
priority: medium
depends_on: [T-L111]
blocks: []
claimed_by: claude/archipelago-island-generation-ZifYP
linked_debt: []
linked_adr: [ADR-001]
created: 2026-05-14
updated: 2026-05-14
completed_date: 2026-05-14
---

# T-L112: Sectional Blend Architecture with Multi-zone and Extended Shape Support

Replace the current two-type, single-scalar blend system with a composable
multi-zone architecture that supports an arbitrary number of map-type regions,
diverse spatial weight shapes (diagonal, radial, band, gradient), and correct
per-zone plate sizing — while keeping the existing `landmassBlendMode` +
`secondaryMapType` API backward compatible.

## Why This Is Needed

### Current design ceiling

The existing blend system (`resolveLandmassBlendWeight()`) produces a single
`[0, 1]` weight per tile that lerps the primary map type toward the secondary.
This model has three hard limits:

1. **Only two map types.** No matter how complex the blend shape, the result is
   always a mix of exactly `mapType` and `secondaryMapType`. A polar-archipelago /
   equatorial-continents / polar-islands layout — the sort of variety found in
   real-world Civilization map scripts — cannot be expressed.

2. **Fixed spatial vocabulary.** The four modes (`none`, `west-east`,
   `north-south`, `quadrants`) are the only shapes available. Diagonal splits,
   radial center-vs-edge distributions, irregular band widths, and gradient-only
   (no hard blend) shapes are impossible without adding new hardcoded modes.

3. **Plates sized for the whole map.** Even after T-L111 adds
   `effectiveAreaFraction` for the two-type case, a three-zone map has no
   mechanism to budget plates correctly for each zone.

### Design rationale for zones over blend modes

A **zone** is a `(mapType, spatialWeight)` pair. The spatial weight is a pure
function `(x: number, y: number) → number` evaluated in normalised map
coordinates `[0, 1] × [0, 1]`. At each tile the weights of all zones are sampled,
normalised to sum to 1.0, and the corresponding `sampleLandmassField` outputs are
blended. This is strictly more general than the current system:

- Two zones with a `gradient` weight reproduces every existing blend mode exactly
- Three or more zones produce multi-region maps
- Any continuous shape can be expressed as a zone weight — diagonal splits,
  concentric rings, off-centre circles, etc.

The key constraint: this must remain **pure, deterministic, and seed-reproducible**
(ADR-001). Zone weight functions are purely mathematical — no randomness — so this
is satisfied.

## New Types in `packages/types/src/index.ts`

```ts
// Replaces / extends WorldgenBlendMode
export type WorldgenZoneWeightDescriptor =
  | { readonly type: "fill" }
  | { readonly type: "gradient"; readonly axis: "x" | "y"; readonly direction: "positive" | "negative"; readonly edgeSoftness?: number }
  | { readonly type: "band"; readonly axis: "x" | "y"; readonly from: number; readonly to: number; readonly edgeSoftness?: number }
  | { readonly type: "radial"; readonly cx: number; readonly cy: number; readonly innerRadius: number; readonly outerRadius: number }
  | { readonly type: "diagonal"; readonly angleDeg: number; readonly midpoint?: number; readonly width?: number; readonly edgeSoftness?: number };

export interface WorldgenZone {
  readonly mapType: MapGenerationType;
  readonly weight: WorldgenZoneWeightDescriptor;
}
```

`WorldgenSettings` gains an optional `zones` field:

```ts
export interface WorldgenSettings {
  // ... existing fields ...
  readonly zones?: readonly WorldgenZone[];
}
```

When `zones` is present it takes precedence over the legacy
`landmassBlendMode` / `secondaryMapType` pair. When absent the system
falls back to the legacy path so all existing recipes continue to work.

**`WorldgenBlendMode`** remains in the type file (it drives the legacy path) but
is no longer extended with new named modes — new shapes are expressed as
`WorldgenZoneWeightDescriptor` values.

## Zone Weight Semantics

All coordinates are in normalised map space: `x ∈ [0, 1]` (west → east),
`y ∈ [0, 1]` (north → south).

| Descriptor | Weight function |
|---|---|
| `"fill"` | Always `1.0` — used for the base zone |
| `"gradient"` (`axis: "x"`, `direction: "positive"`) | `smoothstep(edge0, edge1, x)` — increases eastward; reproduces `"west-east"` blend |
| `"gradient"` (`axis: "y"`, `direction: "positive"`) | Increases southward; reproduces `"north-south"` blend |
| `"band"` | `1.0` where `from ≤ axis ≤ to`, smoothstepped at both edges |
| `"radial"` | `smoothstep(outerRadius, innerRadius, distance(x, y, cx, cy))` — `1.0` inside `innerRadius`, `0.0` outside `outerRadius` |
| `"diagonal"` | Rotates `(x, y)` by `angleDeg`, then applies a `"band"` in the rotated axis |

`edgeSoftness` (default `0.08`) controls the width of the smoothstep transition
zone on both sides of a boundary.

### Legacy → zone mapping

At runtime, when `zones` is absent, synthesise an equivalent zone array:

| Legacy setting | Synthesised zones |
|---|---|
| `landmassBlendMode: "none"` | `[{ mapType, weight: { type: "fill" } }]` |
| `"west-east"`, strength `s` | `[{ mapType, fill }, { secondaryMapType, gradient x positive, strength s }]` |
| `"north-south"`, strength `s` | same with `axis: "y"` |
| `"quadrants"`, strength `s` | `[{ mapType, fill }, { secondaryMapType, diagonal 45°, strength s }, { secondaryMapType, diagonal 135°, strength s }]` — approximates the existing XOR-style quadrant expression |

This synthesis lives in a pure helper `legacySettingsToZones()` in
`packages/logic/src/worldgen/blend.ts` (new file).

## Per-zone Plate Sizing

Each zone that uses a plate-based map type (`"continents"` or `"small-continents"`)
needs its own independently computed plate set. The effective area fraction for
zone `i` is:

```
effectiveFraction_i = (sum of zone_i weight over all tiles) / (total tiles)
```

In practice, compute an estimate analytically from the zone descriptor (no tile
loop needed):

| Descriptor | Estimated area fraction |
|---|---|
| `"fill"` | `1.0` |
| `"gradient"` | `0.5 * strength` |
| `"band"` | `(to - from)` |
| `"radial"` | `π * outerRadius²` (capped at 1.0) |
| `"diagonal"` | `width / (1 / cos(angle))` (band width projected to map area) |

Feed this fraction into the `effectiveAreaFraction` parameter from T-L111 when
building plates for each zone.

## Blending Computation

Replace `resolveLandmassBlendWeight()` with a `sampleZoneWeights()` function:

```ts
function sampleZoneWeights(
  column: number,
  row: number,
  width: number,
  height: number,
  zones: readonly ResolvedWorldgenZone[],  // pre-computed at map start
): readonly number[]
```

Returns one normalised weight per zone (sums to 1.0). Then in
`generateTileSamples()`:

```ts
const weights = sampleZoneWeights(column, r, width, height, resolvedZones);
const composed = {
  heightValue: zones.reduce((acc, zone, i) => acc + zone.landmass.heightValue * weights[i], 0),
  tectonicPressure: zones.reduce((acc, zone, i) => acc + zone.landmass.tectonicPressure * weights[i], 0),
};
```

Where `zone.landmass` is the per-zone `sampleLandmassField` result cached
outside the tile loop (one call per zone per tile, but zone plates and noise
seeds are constructed once upfront).

## New File: `packages/logic/src/worldgen/blend.ts`

Extract and extend all blending logic into this file:

- `legacySettingsToZones(settings: Required<WorldgenSettings>): readonly WorldgenZone[]`
- `resolveZones(zones, width, height, seed, plateDensity): readonly ResolvedWorldgenZone[]` — constructs plates, noise seeds, and weight descriptors for each zone
- `evaluateZoneWeight(descriptor, x, y): number` — pure weight sampler
- `sampleZoneWeights(column, row, width, height, zones): readonly number[]` — normalised

`initial.ts` calls `resolveZones` once before the tile loop and passes the result
into per-tile sampling.

## Recipe Validation Changes

### `packages/logic/src/worldgen/recipe.ts`

- Add `"zones"` to `WORLDGEN_WORLDGEN_KEYS`
- In `normalizeWorldgenSettingsInput()`, validate `zones` as an optional array of
  `WorldgenZone` objects. Each zone must have a valid `mapType` and a
  `weight` object matching one of the `WorldgenZoneWeightDescriptor` shapes.
  Unknown weight types are a validation error. Numeric fields on weight
  descriptors are clamped to `[0, 1]` where semantically appropriate.

### `packages/types/src/index.ts`

- Add `WorldgenZoneWeightDescriptor` union
- Add `WorldgenZone` interface
- Extend `WorldgenSettings.zones`

## Backward Compatibility

- Existing recipes with no `zones` field continue to work through `legacySettingsToZones()`
- Existing presets are unchanged
- `WorldgenBlendMode` is not removed; `landmassBlendMode` and `secondaryMapType`
  remain in `WorldgenSettings` and continue to work when `zones` is absent
- `pnpm typecheck` must pass; all existing Vitest tests must continue to pass

## Relevant Files

- `packages/types/src/index.ts` — new zone types, extended `WorldgenSettings`
- `packages/logic/src/worldgen/blend.ts` — new file, all blend logic
- `packages/logic/src/worldgen/recipe.ts` — zone validation
- `packages/logic/src/worldgen/settings.ts` — add `zones` to defaults (optional, `undefined`)
- `packages/logic/src/state/initial.ts` — replace `resolveLandmassBlendWeight` call with zone-aware path

## Acceptance Criteria

- A `zones` array with a `"fill"` zone plus a `"gradient"` zone reproduces a `"west-east"` blend visually and numerically
- A three-zone map (e.g., north archipelago / equatorial continents / south small-continents via two `"band"` zones) generates three visually distinct regions
- A `"radial"` zone produces a ring or disc of one map type surrounded by another
- A `"diagonal"` zone at 45° produces a diagonal split of the map
- All per-zone plate sets are sized proportionally to each zone's effective area (verified by inspecting plate count for a large map vs. the same map type standalone)
- Legacy `landmassBlendMode` settings produce output numerically identical to their pre-T-L112 output (regression test)
- Recipe validation rejects unknown weight descriptor types and out-of-range numeric fields with a clear error message
- `pnpm typecheck` passes from repo root
- All existing Vitest tests continue to pass (`cd packages/logic && pnpm test`)
