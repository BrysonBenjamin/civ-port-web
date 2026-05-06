# ADR-007: Flat-Top Axial Hex Coordinate System
**Date**: 2026-04-26
**Status**: Accepted

## Context

Multiple hex coordinate systems exist:
- **Offset coordinates** (odd-q / even-q, odd-r / even-r): simple for storage,
  but neighbour calculations require branching.
- **Cube coordinates** (x, y, z with x+y+z=0): elegant math, but three
  components per tile.
- **Axial coordinates** (q, r, with s = -q-r derived): two components per tile,
  clean neighbour math, natural fit for the flat-top layout.

Orientation also matters: **flat-top** hexes have two flat edges at left and
right; **pointy-top** hexes have a vertex at top and bottom. The two layouts
have mirrored world projection formulas.

All code must agree or the rendering and logic will disagree about where tiles
are.

## Decision

All code uses **flat-top axial coordinates** `(q, r)`:

```
HexId   = "q,r"  (e.g., "3,5")
HexCoordinate = { q: number; r: number }
s (derived) = -q - r
```

**World projection** (shared across `@civ/math` and `apps/engine/src/constants.ts`):
```
x = 1.5 * q * SIZE
z = √3 * (r + q/2) * SIZE
```

**Inverse** (world → axial, used for ray-cast picking):
```
q = (2/3 * x) / SIZE
r = (√3/3 * z - x/3) / SIZE
// then round via axialRound()
```

**Two implementations exist deliberately:**

| Location | Purpose |
|----------|---------|
| `packages/math/src/hexMath.ts` | World/rendering math: `axialToWorld`, `worldToAxial`, `axialRound`. Used by engine renderer and `generateMapBuffer`. |
| `packages/logic/src/utils/hexMath.ts` | Game logic math: `hexDistance`, `hexNeighbours`, `hexRing`, `hexArea`. Used only by `@civ/logic` actions and systems. |

They are separate to avoid a circular dependency (`@civ/logic` → `@civ/math`
→ `@civ/types` → back to `@civ/logic`). The world-projection formulas in
`@civ/math` are not needed in game logic; the graph-distance formulas in
`utils/hexMath.ts` are not needed by the renderer.

The `@civ/types` package owns the canonical `HexId` and `HexCoordinate` type
definitions, which both packages re-export.

## Consequences

**Easier:**
- Neighbour calculations are branchless (`coord + direction`).
- Hex distance is a single formula (`(|Δq| + |Δq+Δr| + |Δr|) / 2`).
- The world projection formula is identical between the GPU vertex shader and the
  CPU height sampler in `apps/engine/src/constants.ts` — they always agree.

**Harder:**
- Developers must remember that `q` is the column axis and `r` is the row axis
  in flat-top layout — not the more intuitive x/y.
- The `axialRound()` function is needed when converting continuous world
  coordinates back to discrete hex coordinates (e.g., ray-cast picking).
- Two copies of hex math must be kept behaviourally consistent. Any new
  geometry function should be added to `@civ/math` for rendering use and to
  `utils/hexMath.ts` for logic use if both sides need it.

Renderer-facing border geometry for rivers and cliffs is also defined in
`@civ/math` through the visible-side helpers consumed by the canonical
top-face strip overlay. See `docs/architecture/hex-edge-overlay.md`.
