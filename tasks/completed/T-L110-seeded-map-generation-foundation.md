---
id: T-L110
domain: logic
title: Build deterministic seed-based terrain generation foundation
status: done
priority: high
completed_date: 2026-05-06
adr_impact: [ADR-001, ADR-005, ADR-007]
linked_debt: []
linked_adr: [ADR-001, ADR-005, ADR-007]
created: 2026-05-06
updated: 2026-05-06
---

# T-L110: Seeded Terrain Generation Foundation

Replaced the placeholder modulo-based map generator with a deterministic
seed-based terrain pipeline spanning shared math noise helpers and logic-owned
world generation.

## Result

- Added seeded 2D Perlin/fractal noise utilities plus a Mulberry32-backed
  sampling path in `packages/math/src/noise.ts`
- Rebuilt `generateHexMap()` in `packages/logic/src/state/initial.ts` around
  map-type-aware landmass shaping for `pangaea` and `continents`
- Added secondary elevation sampling, tectonic pressure, latitude-based
  temperature, moisture sampling, biome selection, downhill rivers, and cliff
  placement
- Preserved the existing `generateHexMap(width, height)` surface by extending
  it with optional generation settings instead of forcing all callers to change
- Added spawn-safety overrides for the fixed opening positions used by
  `createInitialState()`
- Added deterministic coverage and worldgen-oriented assertions in
  `packages/logic/tests/terrainValidation.test.ts` and
  `packages/logic/tests/visibility.test.ts`

## Verification

- `git diff --check`
- Ad hoc Node-based smoke checks for seeded noise determinism and generated map
  shape
- Full `pnpm` typecheck and Vitest verification deferred because this worktree
  does not currently have installed `node_modules`
