---
id: T-E108
domain: engine
title: Add seamless east-west wrapped-world rendering
status: done
priority: high
depends_on: [T-L114]
blocks: [T-E109]
claimed_by: ad87/civ-port-web@HEAD
completed_date: 2026-05-07
adr_impact: [ADR-003, ADR-006, ADR-007]
linked_debt: []
linked_adr: [ADR-003, ADR-006, ADR-007]
created: 2026-05-07
updated: 2026-05-07
---

# T-E108: Wrapped World Ghost Rendering

Added a seamless east-west rendering path that duplicates the terrain and
overlay scene into neighboring wrap bands when wrapped-world mode is enabled.

## Result

- Added a shared engine-side wrapped-world helper that computes band offsets
  from the flat-top axial layout and exposes reusable curvature math
- Updated `EngineViewport` to render center, west, and east wrap bands only
  when `sceneData.worldgen.isWrapped` is true
- Extended `TileGrid`, `HexEdgeOverlay`, `ClutterInstanced`, and
  `YieldBillboardInstanced` to accept per-band offsets so terrain and overlays
  remain visually continuous across the seam
- Fixed sandbox local scene loading to preserve engine-only scene metadata such
  as edge overlays and wrapped-world visual settings instead of dropping them
  during local `INIT_MAP` emulation

## Verification

- `pnpm --filter @civ/logic test`
- `pnpm --filter @civ/logic typecheck`
- `pnpm --filter @civ/engine typecheck`
- `pnpm --filter @civ/portal typecheck`
