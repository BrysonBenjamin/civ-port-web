---
id: T-E027
domain: engine
title: Add procedural cloud or ink border transitions between parchment and explored terrain
status: done
priority: normal
depends_on: [T-E026]
blocks: []
claimed_by: d928
completed_date: 2026-04-29
adr_impact: [ADR-005, ADR-006]
linked_debt: []
linked_adr: [ADR-005, ADR-006]
created: 2026-04-29
updated: 2026-04-29
---

# T-E027: Procedural Cloud / Ink Borders

Replaced the hardest cartographic visibility cut lines with a noisy cloud/ink
blend so fogged territory now feels like it is emerging through parchment
instead of being revealed by clean tile boundaries.

## Result

- Reused the shared cloud/noise texture from T-E025 to displace the fog threshold in `TileGrid.tsx`
- Replaced the previous hard `select()`-style unexplored/fog transition with a
  `smoothstep`-driven blend
- Kept the noise projection stable in world space so the reveal edge does not shimmer
- Layered the blend on top of the three-state visibility path from ADR-005
- Preserved the rest of the live TSL terrain stack while changing only the
  visual transition language between parchment and explored space

## Acceptance Criteria Met

- The boundary between parchment and explored terrain is no longer a hard cut-out
- The transition reads as cloudy / torn-ink rather than purely geometric
- The blend remains stable across camera motion because it is projected in world space
- Visibility-state semantics remain intact after the smoothing
- The implementation stays inside the existing TSL / WebGPU renderer path

## Notes

The final edge treatment uses a shared repeatable mask texture instead of a
fully procedural fractal node. That choice kept the implementation compact and
predictable while still achieving the intended cartographic reveal effect.
