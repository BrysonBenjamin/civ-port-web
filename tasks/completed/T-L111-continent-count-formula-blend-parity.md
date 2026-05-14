---
id: T-L111
domain: logic
title: Size-aware continent count formula and cross-type blend parity
status: done
priority: medium
depends_on: [T-L110]
blocks: [T-L112]
claimed_by: claude/archipelago-island-generation-ZifYP
linked_debt: []
linked_adr: [ADR-001]
created: 2026-05-14
updated: 2026-05-14
completed_date: 2026-05-14
---

# T-L111: Size-aware Continent Count Formula and Cross-type Blend Parity

Replace the hardcoded tectonic plate count in `buildContinentalPlates()` with a
map-size-aware formula, extend the formula to cover the `"small-continents"` type
introduced in T-L110, and fix the blend system so that secondary plates are sized
for the fraction of the map they actually occupy rather than the full map area.

## Why This Is Needed

### Problem 1 — Plate count does not scale with map size

`buildContinentalPlates()` currently computes:

```ts
const plateCount = Math.max(3, Math.min(7, Math.round((area / 360) * plateDensity)));
```

For a 24×24 map (576 tiles) this bottoms out at 3 plates. For a 96×96 map (9 216
tiles) this caps at 7. The cap means large maps get the same continent layout as
medium maps. The floor means small maps get more continents than feel natural.
Neither extreme is driven by any principled formula.

The fix: derive plate count from the geometric mean of the map dimensions, scaled
by a per-type tiles-per-plate target and clamped to a per-type min/max:

```
plateCount = clamp(
  MIN_PLATES[mapType],
  MAX_PLATES[mapType],
  round(sqrt(width * height) / TILES_PER_PLATE_UNIT[mapType] * plateDensity)
)
```

Suggested constants (tune during implementation):

| map type | TILES_PER_PLATE_UNIT | MIN_PLATES | MAX_PLATES |
|---|---|---|---|
| `"continents"` | 7.5 | 3 | 9 |
| `"small-continents"` | 4.5 | 4 | 14 |

`"pangaea"` and `"archipelago"` do not use `buildContinentalPlates()` so they are
unaffected. `"pangaea"` uses a radial falloff; `"archipelago"` (T-L110) uses
high-frequency noise scatter.

### Problem 2 — Secondary plates are oversized for their blend region

When `landmassBlendMode` is `"west-east"` and `landmassBlendStrength` is `1.0`,
the secondary map type applies to roughly the eastern half of the map — ~50 % of
tiles. But `buildContinentalPlates()` is called with the full `width × height`
area, so the secondary type gets the same number of plates as if it owned the
whole map. The resulting plates are spaced for a full-map footprint, making the
eastern half appear to have far fewer distinct landmasses than a standalone
`"continents"` map of the same half-size would.

The fix: pass an `effectiveArea` parameter to the plate-building call for the
secondary type. Derive `effectiveArea` from the blend mode and strength:

| blend mode | effective area fraction |
|---|---|
| `"none"` | 0 (secondary unused) |
| `"west-east"` or `"north-south"` | `0.5 * landmassBlendStrength` |
| `"quadrants"` | `0.5 * landmassBlendStrength` (two opposite quadrants) |

So the secondary plate count formula becomes:

```
secondaryPlateCount = clamp(
  MIN_PLATES[secondaryMapType],
  MAX_PLATES[secondaryMapType],
  round(sqrt(width * height * effectiveAreaFraction)
        / TILES_PER_PLATE_UNIT[secondaryMapType] * plateDensity)
)
```

This keeps a minimum of `MIN_PLATES` so that even a small blend region still
receives at least a couple of distinct landmasses.

### Problem 3 — `"small-continents"` needs smaller plate radii

The anchor plates in `buildContinentalPlates()` are sized for large continental
footprints (`radiusX ≈ 0.30–0.34`, `radiusY ≈ 0.48–0.56` in normalised space).
`"small-continents"` should produce landmasses that are noticeably smaller. The
plate builder should accept a `plateScale` parameter (`1.0` for
`"continents"`, `0.6` for `"small-continents"`) and multiply all radius values
by that scalar.

## What to Do

### 1. Refactor `buildContinentalPlates()` in `packages/logic/src/state/initial.ts`

Change its signature to:

```ts
function buildContinentalPlates(
  seed: number,
  width: number,
  height: number,
  plateDensity: number,
  mapType: MapGenerationType,        // new
  effectiveAreaFraction?: number,    // new, defaults to 1.0
): Plate[]
```

- Replace the old formula with the per-type formula above
- Multiply all anchor `radiusX`/`radiusY` by a `plateScale` derived from `mapType`
- Thread `effectiveAreaFraction` into the area calculation for secondary calls

### 2. Update call sites in `generateTileSamples()`

Primary plates call:
```ts
buildContinentalPlates(options.seed, width, height, options.tectonicPlateDensity, options.mapType)
```

Secondary plates call:
```ts
buildContinentalPlates(
  secondarySeed, width, height, options.tectonicPlateDensity,
  options.secondaryMapType,
  deriveSecondaryEffectiveArea(options),   // new helper
)
```

Add `deriveSecondaryEffectiveArea(options: Required<WorldgenSettings>): number`
that maps blend mode → effective area fraction (table above).

### 3. Extend `sampleLandmassField()` branch for `"small-continents"`

The function currently branches on `"pangaea"` vs everything else. After T-L110
adds `"archipelago"` and `"small-continents"`, the branch for `"small-continents"`
must reach the plate-field path (same as `"continents"`) with no further changes
needed — the smaller radii from step 1 handle the rest. Document this explicitly
so future implementers do not accidentally redirect `"small-continents"` to the
radial or noise-scatter paths.

### 4. Add/update per-type river and lake threshold entries

If T-L110 has not yet been merged, stub the entries for `"small-continents"` here:

| Constant | small-continents |
|---|---|
| `MIN_RIVER_SOURCE_INLAND_DISTANCE` | 3 |
| `MIN_RIVER_EDGE_COUNT` | 3 |
| `MIN_LAKE_INLAND_DISTANCE` | 3 |

### 5. Update recipe validation

No type changes needed (T-L110 handles that). Verify that `resolveWorldgenSettings()`
still clamps `tectonicPlateDensity` correctly for the extended range.

## Relevant Files

- `packages/logic/src/state/initial.ts` — `buildContinentalPlates()`, `generateTileSamples()`, per-type lookup tables
- `packages/types/src/index.ts` — `MapGenerationType` (extended by T-L110)
- `packages/logic/src/worldgen/settings.ts` — `resolveWorldgenSettings()`

## Acceptance Criteria

- A 24×24 `"continents"` map generates 3–4 plates; a 96×96 map generates 7–9 plates
- A 48×48 `"small-continents"` map generates noticeably more, smaller plates than the same-size `"continents"` map
- A `"west-east"` blend between `"continents"` (primary) and `"small-continents"` (secondary) at strength 1.0 produces secondary landmasses sized for half-map area, not full-map area — visible as more evenly distributed islands in the eastern half
- `pnpm typecheck` passes from repo root
- All existing Vitest tests continue to pass (`cd packages/logic && pnpm test`)
- No `Math.random()` introduced — all randomness uses the seeded `createWorldgenSubstream` path already in use
