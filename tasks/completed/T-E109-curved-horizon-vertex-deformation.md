---
id: T-E109
domain: engine
title: Add curved-horizon vertex deformation for wrapped worlds
status: done
priority: high
depends_on: [T-E108]
blocks: []
claimed_by: ad87/civ-port-web@HEAD
completed_date: 2026-05-07
adr_impact: [ADR-006, ADR-007]
linked_debt: []
linked_adr: [ADR-006, ADR-007]
created: 2026-05-07
updated: 2026-05-07
---

# T-E109: Curved Horizon Vertex Deformation

Layered an engine-local curved-horizon effect on top of the wrapped-world
rendering path without serializing curvature into shared world state.

## Result

- Added a dedicated `Wrapped World` section to the existing worldgen seed
  playground with `isWrapped`, `showCornerMarkers`, `curvedHorizon`, and
  `curvatureFactor` controls
- Fed engine-local curvature settings through `EngineSceneData.wrappedWorld`
  rather than the protocol or shared worldgen settings
- Applied quadratic horizon drop-off to terrain vertices in `TileGrid` and
  matched the same vertical deformation on edge overlays, clutter instances,
  and yield billboards
- Added a dedicated editable `World Seed` HUD card in `/play` with local draft
  controls for map type, seed, and east-west wrapping plus URL synchronization

## Verification

- `pnpm --filter @civ/logic test`
- `pnpm --filter @civ/logic typecheck`
- `pnpm --filter @civ/engine typecheck`
- `pnpm --filter @civ/portal typecheck`
