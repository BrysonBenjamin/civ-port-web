---
id: T-X018
domain: cross
title: Track single-tile graphic pack coverage
status: in-progress
priority: high
depends_on: [T-X012, T-X017]
blocks: []
claimed_by: codex/relief-visual-performance
linked_debt: []
linked_adr: [ADR-005, ADR-007]
created: 2026-05-18
updated: 2026-05-19
---

# T-X018: Single-Tile Graphic Pack Coverage Checklist

Use this as the source-of-truth checklist for terrain art-pack coverage.
“Single-tile” here means the full visual state that can exist on one hex before
adjacency bonuses, district layouts, or multi-tile wonders are considered:
base terrain, relief, resident feature, local edge treatment, visibility, and
single-tile overlay props.

## Legality Anchors

- Rainforest is legal on `plains` and `plains hills` only.
- Woods is legal on any non-water, non-snow, non-desert, non-mountain tile.
- Marsh is legal on `grassland flat` only.
- Floodplains is legal on `desert`, `plains`, or `grassland` flat tiles with an
  adjacent river edge.
- Reef is legal on `coast` only.
- Oasis is legal on `desert flat` only.
- Volcano is legal on mountain relief only.
- Volcanic soil is legal on fertile flat/hill land, not `snow`, `desert`, or
  mountain relief.

## Terrain Foundations

- [ ] Plains flat
- [ ] Plains hills
- [ ] Plains mountains
- [ ] Grassland flat
- [ ] Grassland hills
- [ ] Grassland mountains
- [ ] Tundra flat
- [ ] Tundra hills
- [ ] Tundra mountains
- [ ] Desert flat
- [ ] Desert hills
- [ ] Desert mountains
- [ ] Snow flat
- [ ] Snow hills
- [ ] Snow mountains
- [ ] Coast flat
- [ ] Ocean flat
- [ ] Lake flat

## Woods Coverage

- [ ] Plains flat woods
- [ ] Plains hills woods
- [ ] Grassland flat woods
- [ ] Grassland hills woods
- [ ] Tundra flat woods
- [ ] Tundra hills woods

## Rainforest Coverage

- [ ] Plains flat rainforest
- [ ] Plains hills rainforest

## Flat-Locked Organic Features

- [ ] Grassland flat marsh
- [ ] Desert flat floodplains with river
- [ ] Plains flat floodplains with river
- [ ] Grassland flat floodplains with river
- [ ] Desert flat oasis

## Water / Frozen Features

- [ ] Coast reef
- [ ] Ocean ice
- [ ] Coast ice

## Tectonic / Volcanic Features

- [ ] Plains flat geothermal fissure
- [ ] Plains hills geothermal fissure
- [ ] Grassland flat geothermal fissure
- [ ] Grassland hills geothermal fissure
- [ ] Tundra flat geothermal fissure
- [ ] Tundra hills geothermal fissure
- [ ] Desert flat geothermal fissure
- [ ] Desert hills geothermal fissure
- [ ] Snow flat geothermal fissure
- [ ] Snow hills geothermal fissure
- [ ] Plains flat volcanic soil
- [ ] Plains hills volcanic soil
- [ ] Grassland flat volcanic soil
- [ ] Grassland hills volcanic soil
- [ ] Tundra flat volcanic soil
- [ ] Tundra hills volcanic soil
- [ ] Plains mountain volcano
- [ ] Grassland mountain volcano
- [ ] Tundra mountain volcano
- [ ] Desert mountain volcano
- [ ] Snow mountain volcano

## Relief Physics / Material Read

- [ ] Each land biome keeps a distinct `flat` top-face read
- [ ] Each land biome keeps a distinct `hills` crest/shoulder read
- [ ] Each land biome keeps a distinct `mountains` peak/sidewall read
- [ ] Hill props preserve readable hill silhouette underneath
- [ ] Mountain relief stays readable without overlay features
- [ ] Marsh stays low and flat instead of inheriting hill physics
- [ ] Floodplains stays visibly river-fed and flat
- [ ] Rainforest canopies do not erase the underlying plains-vs-hills read
- [ ] Woods clusters still expose the underlying terrain family
- [ ] Coast, ocean, and lake water treatments read as separate materials

## Edge-State Read

- [ ] River over plains flat
- [ ] River over grassland flat
- [ ] River over tundra flat
- [ ] River over desert flat
- [ ] River over hill relief
- [ ] Cliff against coast
- [ ] Cliff against hill relief
- [ ] Cliff against mountain relief
- [ ] River + floodplains pairing
- [ ] River + woods pairing
- [ ] River + rainforest pairing

## State Overlays

- [ ] Visible state for each major terrain family
- [ ] Fogged state for each major terrain family
- [ ] Unexplored state for each major terrain family
- [ ] City border over open land
- [ ] City border over woods
- [ ] City border against mountain relief
- [ ] City border against coast/ocean
- [ ] Selection ring on flat land
- [ ] Selection ring on hills
- [ ] Selection ring on coast

## Overlay Follow-On

- [ ] Resource prop families still inherit the correct terrain/relief foundation
- [ ] Improvement prop families still inherit the correct terrain/relief foundation
- [ ] City-center cue remains readable on flat land, hills, coast-adjacent land, and snowy land
- [ ] Yield chips remain readable over flat land, hills, woods, rainforest, coast, and mountain-adjacent tiles

## Sandbox Review Targets

- [x] `single-tile-explorer` reflects the current legality rules
- [ ] `low-poly-feature-legality-review` reflects only legal feature placements
- [ ] `low-poly-resource-improvement-gallery` uses legal terrain-feature foundations
- [ ] `low-poly-gameplay-fixture` samples enough of the matrix to catch style drift quickly

## Follow-Up Notes

- 2026-05-18 implementation pass: `single-tile-explorer` now exposes URL-addressable
  graphics checklist presets for all terrain foundations, legal woods/rainforest
  cases, flat-locked organic features, water/frozen features, tectonic/volcanic
  features, representative edge states, and visibility states. Use
  `?env=sandbox&scenario=single-tile-explorer&renderProfile=lowPolyFacets&tilePreset=<preset>&view=oblique`
  to jump directly into a case during art review.
- 2026-05-18 material pass: `lowPolyFacets` relief shading now blends hill and
  mountain facet ramps back toward the tile's base biome color, so grassland,
  plains, tundra, desert, and snow relief can be assessed as terrain-specific
  combinations rather than generic hill/mountain colors.
- 2026-05-18 browser smoke pass: visited representative presets for plains
  hills, desert hills, plains-hill rainforest, coast reef, mixed river/cliff
  edges, and unexplored woods hills. Each loaded with the expected
  rendered terrain/relief/feature metadata and no validation error. Playwright
  screenshots do not reliably capture the WebGPU canvas content in this setup,
  so the detailed art-acceptance boxes below should stay unchecked until a live
  browser visual pass confirms the actual rendered look.
- 2026-05-19 legality pass: desert woods and desert hill woods were removed from
  the shared legality rules, worldgen, sandbox presets, and the checklist
  baseline so the low-poly review surface matches the live authored/gameplay
  surface again.
