---
id: T-E101
domain: engine
title: Expand terrain surfacing to exhaustive biome splats and hill-aware normals
status: blocked
priority: high
depends_on: [T-E100]
blocks: []
claimed_by: null
linked_debt: []
linked_adr: [ADR-005, ADR-006, ADR-007]
created: 2026-04-30
updated: 2026-04-30
---

# T-E101: Exhaustive Terrain Splat & Hill-Aware Normal Mapping

Expand the current `TileGrid.tsx` / `SplatMaterial.ts` path so terrain shading
supports the full shared biome taxonomy and the chosen hill-elevation strategy
from `T-E100`.

## Blocked By

`T-E100` must settle the hill displacement / seam strategy first. The current
shared terrain taxonomy also does not distinguish `coast` from `ocean`, so this
task must either coordinate with `T-L101` or document a temporary render-side
coast heuristic.

## Scope

- Replace the current grass-vs-rock splat path with multi-biome texturing and
  normal treatment for `grassland`, `plains`, `desert`, `tundra`, `snow`, and
  `ocean`
- Resolve how `coast` is represented: first-class shared terrain value or an
  engine-side derived presentation layer
- Ensure hill variants consume the existing `elevation` buffer lane and keep
  cliff shading, normals, and texture transitions stable
- Keep the material stack TSL-only and compatible with Studio / Sandbox tuning

## Relevant Files

- `apps/engine/src/TileGrid.tsx`
- `apps/engine/src/renderer/materials/SplatMaterial.ts`
- `packages/assets/src/index.ts`
- `packages/assets/src/terrainPalette.ts`
- `packages/math/src/bufferMath.ts`

## Acceptance Criteria

- Distinct texture and normal treatment exists for every supported base terrain
- Hill rendering uses the elevation path selected by `T-E100`
- Coast handling is explicitly resolved rather than implied
- No GLSL or non-instanced fallback path is introduced

