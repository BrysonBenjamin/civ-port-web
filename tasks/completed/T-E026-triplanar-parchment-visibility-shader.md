---
id: T-E026
domain: engine
title: Implement tri-planar parchment and fog-state visibility shading in TileGrid
status: done
priority: high
depends_on: [T-E025]
blocks: [T-E027]
claimed_by: d928
completed_date: 2026-04-29
adr_impact: [ADR-005, ADR-006, ADR-007]
linked_debt: []
linked_adr: [ADR-005, ADR-006, ADR-007]
created: 2026-04-29
updated: 2026-04-29
---

# T-E026: Tri-Planar Parchment Visibility Shader

Extended the terrain visibility shader so unexplored tiles now render as a
continuous parchment projection, fogged tiles use a stylized stale-intel pass,
and visible terrain keeps the fully lit live map treatment.

## Result

- Added parchment and cloud-mask texture inputs to the shared `TileGrid` path
- Switched unexplored terrain from “darkened splat” to a world-space parchment projection
- Updated fogged terrain to use a sepia/grayscale treatment rather than simple dimming
- Added animated ocean shimmer on currently visible tiles and left the fogged
  variant on a frozen phase to indicate stale intel
- Preserved the live TSL material stack; no GLSL path was introduced
- Adapted `ClutterInstanced.tsx` so unexplored tiles no longer render full-color
  feature meshes on top of the parchment layer
- Split visible and fogged feature rendering so fog-state clutter is recolored
  and visible trees can sway while fogged trees remain static

## Acceptance Criteria Met

- Unexplored tiles render from the parchment texture rather than the normal splat map
- The parchment projection is continuous across world space rather than per-hex UV stamps
- Fogged tiles preserve terrain identity but render through a stylized sepia pass
- Visible tiles keep the full-color terrain path
- Newly introduced time-based terrain and tree motion freeze in fog while visible terrain stays live
- The implementation remains entirely inside the existing TSL / WebGPU renderer path

## Notes

The codebase did not previously have any feature-animation system, so the task
was adapted by adding a lightweight sway path to visible tree instances and
keeping fogged instances static. That made the visibility semantics materially
clearer without widening the production IPC or abandoning the existing renderer.
