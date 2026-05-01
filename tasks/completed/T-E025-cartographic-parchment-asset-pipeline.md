---
id: T-E025
domain: engine
title: Build the cartographic parchment texture pipeline for fog-of-war rendering
status: done
priority: high
depends_on: []
blocks: [T-E026, T-E027]
claimed_by: d928
completed_date: 2026-04-29
adr_impact: [ADR-005, ADR-006]
linked_debt: []
linked_adr: [ADR-005, ADR-006]
created: 2026-04-29
updated: 2026-04-29
---

# T-E025: Cartographic Parchment Asset Pipeline

Built the texture pipeline needed for the unexplored-map cartographic treatment,
including generated parchment assets, a shared asset-manifest entry, and a
repeat-wrapped engine texture-loading seam.

## Result

- Generated a seamless parchment texture at
  `apps/engine/public/assets/textures/parchment-base.png`
- Generated a repeatable cloud/noise mask at
  `apps/engine/public/assets/textures/noise.png` for cartographic edge blending
- Extended `packages/assets/src/index.ts` with shared manifest entries for
  `PARCHMENT_BASE` and `INK_CLOUD_MASK`
- Created `apps/engine/src/visuals/factory/AssetLoader.ts` to load tiled textures
  through `THREE.TextureLoader`
- Configured loaded cartographic textures with `RepeatWrapping` on both axes
- Exposed the loaded parchment and cloud-mask textures through a reusable hook
  so the terrain material path can consume them without sandbox-only shortcuts

## Acceptance Criteria Met

- A seamless parchment texture exists under `apps/engine/public/assets/textures/`
- The texture is addressable through the shared asset manifest
- The engine loads the texture with repeat wrapping enabled on both axes
- The parchment texture can be passed into the terrain material path as a shared input
- The optional secondary cartographic mask texture is available for later shading work

## Notes

The external sprint notes referenced an `AssetLoader.ts` file that did not
exist in this checkout. The implementation created that seam in
`apps/engine/src/visuals/factory/AssetLoader.ts` so future texture-backed
render tasks have a shared bootstrap path instead of more inline loading logic.
