---
id: T-L114
domain: logic
title: Add wrapped-world hex math and seam-aware pathfinding
status: done
priority: high
depends_on: []
blocks: [T-E108]
claimed_by: ad87/civ-port-web@HEAD
completed_date: 2026-05-07
adr_impact: [ADR-001, ADR-007]
linked_debt: []
linked_adr: [ADR-001, ADR-007]
created: 2026-05-07
updated: 2026-05-07
---

# T-L114: Wrapped World Hex Math

Implemented east-west wrapped-world logic so seam-adjacent hexes can behave as
true neighbours throughout gameplay and world generation instead of only in the
renderer.

## Result

- Extended shared worldgen settings with `isWrapped` and carried the normalized
  flag through `createInitialState()`, `generateWorldSnapshot()`, and
  `GameState.worldgen`
- Added wrap-aware hex helpers for distance, neighbours, area queries, and
  path traversal in both logic and shared math utilities
- Updated movement, attack range, city founding, district adjacency, modifier
  terrain checks, loyalty pressure, visibility, and worldgen neighbour/distance
  passes to respect the seam when wrapping is enabled
- Added regression coverage for seam-shortest distance, wrapped neighbour
  expansion, wrapped path traversal, seam visibility, and deterministic wrapped
  world generation

## Verification

- `pnpm --filter @civ/logic test`
- `pnpm --filter @civ/logic typecheck`
- `pnpm --filter @civ/engine typecheck`
- `pnpm --filter @civ/portal typecheck`
