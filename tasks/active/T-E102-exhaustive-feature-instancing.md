---
id: T-E102
domain: engine
title: Expand feature instancing to exhaustive overlay coverage
status: blocked
task_type: coverage
priority: high
parent_epic: T-E122
delivery_wave: wave-2
depends_on: [T-X012]
blocks: []
claimed_by: null
verification_surface: sandbox feature legality reviews and mixed-content coverage galleries
linked_debt: []
linked_adr: [ADR-005, ADR-006, ADR-007]
created: 2026-04-30
updated: 2026-05-20
---

# T-E102: Exhaustive Feature Instancing Pipeline

Extend the current feature renderer beyond `woods`, `rainforest`, and
`mountains` so the engine can render the broader terrain-overlay set.

## Blocked By

The active `T-X012` rollout still owns the final shared taxonomy and
transitional compatibility rules for several requested states such as `oasis`,
`floodplains`, `ice`, and `volcanic_soil`. That cross-package work needs to
finish before engine coverage can treat the schema as settled.

## Scope

- Extend `AssetManifest.models.features` and `ClutterInstanced.tsx` /
  `FeatureAssetInstanced.tsx` for the supported overlay feature set
- Add instance-batch rules for vegetation, geological, and water features
- Decide which overlays are best modeled as GLBs, which need emissive material
  treatment, and which need a companion shader or particle pass
- Keep placement compatible with future hill-elevation sampling and feature
  suppression rules

## Relevant Files

- `apps/engine/src/ClutterInstanced.tsx`
- `apps/engine/src/FeatureAssetInstanced.tsx`
- `packages/assets/src/index.ts`
- `packages/types/src/index.ts`

## Acceptance Criteria

- Shared feature taxonomy and engine asset manifest stay in sync
- Instanced rendering covers the supported overlay features without per-tile
  draw calls
- `geothermal_fissure` has a defined emissive / FX path rather than a plain
  static mesh drop-in
- Sandbox coverage exists for visual verification
