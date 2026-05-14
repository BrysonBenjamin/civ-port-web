---
id: T-L110
domain: logic
title: Archipelago and small-continents-with-islands map types
status: done
priority: medium
depends_on: []
blocks: []
claimed_by: claude/archipelago-island-generation-ZifYP
linked_debt: []
linked_adr: [ADR-001]
created: 2026-05-14
updated: 2026-05-14
completed_date: 2026-05-14
---

# T-L110: Archipelago and Small Continents with Islands Map Types

Add two new `MapGenerationType` values — `"archipelago"` and `"small-continents"` — that sit alongside the existing `"pangaea"` and `"continents"` types and produce distinct landmass distributions at generation time.

## Background

The current `MapGenerationType` union (`"pangaea" | "continents"`) covers only the two poles of landmass concentration. There is no map type that produces a fragmented ocean world of small islands (archipelago) or the middle-ground of several modest continents ringed by island chains (small-continents). Both are classic Civilization map types and are needed to support a wider range of gameplay experiences.

The landmass generation pipeline lives in `packages/logic/src/state/initial.ts`. It uses `sampleLandmassField()` to score tiles as land or ocean, with per-type tectonic plate counts and thresholds already keyed off `mapType` in lookup tables near the top of that file. New types slot cleanly into the same lookup tables.

## What to Do

### 1. Extend `MapGenerationType` in `packages/types/src/index.ts`

```ts
export type MapGenerationType = "pangaea" | "continents" | "archipelago" | "small-continents";
```

### 2. Add entries to `WORLDGEN_MAP_TYPES` in `packages/logic/src/worldgen/recipe.ts`

The `WORLDGEN_MAP_TYPES` constant guards recipe validation. Add `"archipelago"` and `"small-continents"` to the tuple and update the validation error message accordingly.

### 3. Add per-type tuning constants in `packages/logic/src/state/initial.ts`

The file already has per-`MapGenerationType` lookup objects for `MIN_RIVER_SOURCE_INLAND_DISTANCE`, `MIN_RIVER_EDGE_COUNT`, `MIN_RIVER_SOURCE_RAINFALL_SCORE`, and `MIN_LAKE_INLAND_DISTANCE`. Add entries for both new types. Suggested starting values:

| Constant | archipelago | small-continents |
|---|---|---|
| `MIN_RIVER_SOURCE_INLAND_DISTANCE` | 2 | 3 |
| `MIN_RIVER_EDGE_COUNT` | 2 | 3 |
| `MIN_RIVER_SOURCE_RAINFALL_SCORE` | (same formula as `continents`) | (same formula as `continents`) |
| `MIN_LAKE_INLAND_DISTANCE` | 2 | 3 |

### 4. Tune `sampleLandmassField()` for new types

`sampleLandmassField()` in `initial.ts` currently branches on `"pangaea"` vs everything else for its pole-attraction and land-threshold logic. Extend this branching:

- **`"archipelago"`**: lower global land threshold (~0.52–0.55), fewer and smaller tectonic plates (1–2), high noise frequency so landmasses fragment into separate islands with no single dominant continent. Target ~25–35% land coverage.
- **`"small-continents"`**: moderate land threshold (~0.58–0.60), 3–4 tectonic plates each half the radius of a standard `"continents"` plate, plus a second pass of high-frequency island noise overlaid at ~20% weight to scatter coastal islands. Target ~40–45% land coverage.

The tectonic plate count is determined at the call site in `generateWorldSnapshot()`:
```ts
const plates = options.mapType === "continents"
  ? generateContinentalPlates(...)
  : generatePangaeaPlates(...);
```
Extend this to dispatch all four types.

### 5. Add preset definitions in `packages/logic/src/worldgen/recipe.ts`

Add at least one preset per new map type to `WORLDGEN_PRESET_DEFINITIONS` and update `WorldgenRecipePresetId` in `packages/types/src/index.ts`:

```ts
{ id: "island-archipelago", label: "Island Archipelago", description: "...", worldgen: { mapType: "archipelago", ... } }
{ id: "small-continents-islands", label: "Small Continents & Islands", description: "...", worldgen: { mapType: "small-continents", ... } }
```

### 6. Update `DEFAULT_WORLDGEN_SETTINGS` if needed

`mapType` defaults to `"pangaea"` — no change needed. Verify `resolveWorldgenSettings()` in `settings.ts` requires no changes for the new type strings.

## Relevant Files

- `packages/types/src/index.ts` — `MapGenerationType`, `WorldgenRecipePresetId`
- `packages/logic/src/worldgen/recipe.ts` — `WORLDGEN_MAP_TYPES`, `WORLDGEN_PRESET_DEFINITIONS`
- `packages/logic/src/worldgen/settings.ts` — `DEFAULT_WORLDGEN_SETTINGS`, `resolveWorldgenSettings`
- `packages/logic/src/state/initial.ts` — per-type lookup tables, `sampleLandmassField()`, plate dispatch

## Acceptance Criteria

- `MapGenerationType` includes `"archipelago"` and `"small-continents"`; TypeScript compilation passes from repo root (`pnpm typecheck`)
- `normalizeWorldgenRecipe()` accepts recipes with either new `mapType` without validation errors
- `"archipelago"` maps produce visually fragmented landmasses with no single dominant continent and ~25–35% land tiles
- `"small-continents"` maps produce 3–4 modest landmasses with scattered coastal island tiles and ~40–45% land coverage
- Both new types coexist with `"pangaea"` and `"continents"` — all four produce distinct, reproducible outputs for the same seed
- All existing Vitest tests continue to pass (`cd packages/logic && pnpm test`)
- At least one preset is registered for each new map type and appears in the recipe preset list
