---
id: T-E018
domain: engine
title: Integrate GLB feature assets for forest, rainforest, and mountain tiles
status: done
priority: high
completed_date: 2026-04-28
adr_impact: [ADR-005, ADR-006, ADR-007]
linked_debt: []
linked_adr: [ADR-005, ADR-006, ADR-007]
created: 2026-04-28
updated: 2026-04-28
---

# T-E018: Integrate GLB Feature Assets

Integrated the provided GLB files so `woods`, `rainforest`, and `mountains`
now render as real feature assets in the engine with tile-scale normalization,
feature-aware color treatment, and standalone sandbox visibility.

## Result

- Committed the supplied GLBs to `apps/engine/public/assets/models/features/`
- Added `AssetManifest.models.features` entries in `@civ/assets`
- Extended `TerrainPalettePreset` with feature color tokens for canopy, bark,
  and stone treatment
- Replaced the placeholder cone clutter path with GLB-backed instanced feature
  rendering in `apps/engine/src/ClutterInstanced.tsx`
- Added `apps/engine/src/FeatureAssetInstanced.tsx` to normalize GLB bounds,
  bake scene transforms, and render instanced feature meshes
- Added a dedicated mountain feature pass alongside woods and rainforest
- Seeded standalone engine sandbox maps with `woods`, `rainforest`, and
  `mountains` so the feature assets show up without portal-side map data
- Verified with `pnpm --filter @civ/engine typecheck` and
  `pnpm --filter @civ/engine build`

## Assets

- `apps/engine/public/assets/models/features/palm-tree.glb`
- `apps/engine/public/assets/models/features/forest-tree.glb`
- `apps/engine/public/assets/models/features/mountain.glb`

## Acceptance Criteria Met

- `woods` and `rainforest` tiles render GLB tree assets instead of the old
  cone placeholder instances
- Tree material treatment now pushes foliage toward readable green tones in the
  default lighting setup
- `mountains` tiles render the supplied mountain GLB only on mountain-feature
  hexes
- Model bounds are normalized against `HexConstants.SIZE` so mountains and
  trees land at intentional per-tile scale despite very different source-unit
  dimensions
- Mountain material treatment now reads as stone and aligns with the terrain
  palette cliff colors
- No GLSL `ShaderMaterial` path was introduced; the feature layer stays within
  the engine's existing WebGPU-compatible material model
- The change remains display-only and does not alter shared command/state logic

## Notes

The main implementation wrinkle was source-asset normalization: the forest tree,
palm tree, and mountain GLBs shipped at very different native scales, so the
final renderer bakes each GLB's scene transforms and bounds into a shared
instanced path before applying per-tile placement and scale jitter.
