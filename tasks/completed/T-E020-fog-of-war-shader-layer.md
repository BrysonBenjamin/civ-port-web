---
id: T-E020
domain: engine
title: Add fog-of-war shader layer to TileGrid.tsx
status: done
priority: normal
completed_date: 2026-04-29
adr_impact: [ADR-005, ADR-006]
linked_debt: []
linked_adr: [ADR-005, ADR-006]
created: 2026-04-29
updated: 2026-04-29
---

# T-E020: Fog of War Shader Layer

Added a fog-of-war shading layer to `apps/engine/src/TileGrid.tsx` by reading
the second ADR-005 buffer chunk and threading visibility through the engine's
existing TSL material pipeline.

## Result

- Read the tail `vec3` chunk (`elevation`, `featureType`, `visibility`) from
  the instanced tile buffer in `TileGrid.tsx`
- Bound the metadata chunk's `z` component as the tile `visibility` node
- Added a TSL unexplored path that darkens tiles to near-black
- Added a TSL fog-of-war path that desaturates terrain toward grayscale and
  dims it before final color output
- Applied the visibility overlay to both the solid-palette terrain path and the
  splat-material path used by the live renderer
- Promoted tile visibility to a three-state numeric band in `@civ/math`
  (`0 = unexplored`, `1 = fog_of_war`, `2 = visible`)
- Updated standalone Sandbox fixtures and the ADR/buffer docs to match the live
  visibility contract

## Acceptance Criteria Met

- Visibility is consumed from the shared tile buffer rather than ad hoc state
- Unexplored tiles darken directly inside the TSL node graph
- Fogged tiles desaturate and dim without introducing a separate GLSL material
- The overlay sits on top of the existing debug/terrain color resolution path
- The engine remains display-only and stays within the WebGPU + TSL renderer model

## Notes

The original backlog note assumed a two-state numeric encoding. The final
implementation aligned the renderer with the logic package's three semantic
states by reserving `2` for currently visible tiles while keeping the shader
conditions explicit for `0` and `1`.
