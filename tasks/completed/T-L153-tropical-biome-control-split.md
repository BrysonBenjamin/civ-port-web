---
id: T-L153
domain: logic
title: Split tropical biome tuning from global rainforest density
status: done
priority: normal
depends_on: [T-L149]
blocks: []
claimed_by: civ-port-web@HEAD
linked_debt: []
linked_adr: [ADR-001, ADR-005, ADR-007]
created: 2026-05-16
updated: 2026-05-16
completed_date: 2026-05-16
---

# T-L153: Tropical Biome Control Split

`rainforestDensity` currently handles two related but different ideas:

- how easy it is for rainforest to appear in general
- how strongly hot tropical bands should prefer rainforest over woods or marsh

The recent tropical rainforest work moved the system in the right direction,
but the control surface is still overloaded. This task splits those tuning
concerns so mapgen can increase tropical rainforest presence without
accidentally over-wetting every warm biome.

## Scope

- Add a dedicated tropical biome bias control to worldgen settings, recipe
  serialization, and shareable URL state
- Keep `rainforestDensity` focused on general rainforest permissiveness while
  the new control shapes tropical preference specifically
- Update climate signal helpers and reporting so debug/inspection surfaces can
  explain both controls independently
- Refresh architecture docs that still describe rainforest placement as a
  simple global threshold tweak

## Relevant Files

- `packages/logic/src/worldgen/settings.ts`
- `packages/logic/src/worldgen/terrain.ts`
- `packages/logic/src/worldgen/recipe.ts`
- `apps/portal/src/components/MapgenSidebar.tsx`
- `apps/portal/src/lib/worldgenShare.ts`
- `docs/architecture/mapgen-platform.md`

## Acceptance Criteria

- Worldgen can tune “more rainforest globally” separately from “more tropical
  rainforest specifically”
- Shared recipe/share surfaces preserve deterministic round-tripping for the
  new control
- Debug/inspection surfaces can explain tropical biome preference without
  implying that all rainforest behavior comes from one scalar

## Progress

- Added a dedicated `tropicalRainforestBias` worldgen control in shared types,
  worldgen settings resolution, and recipe normalization/compilation
- Split the tropical rainforest helper so `rainforestDensity` handles general
  rainforest permissiveness while `tropicalRainforestBias` specifically scales
  the extra hot-band rainforest preference
- Updated `/play` and playground climate-gate inspector copy so tiles now show
  both the tropical band signal and the tropical rainforest bias scalar
- Refreshed the architecture doc text that previously described rainforest
  placement as a single global threshold tweak

## Completion

- Recipe normalization, compiled worldgen, inspector reporting, and snapshot
  coverage now all pass with the new dedicated tropical bias control
