---
id: T-E032
domain: engine
title: Camera bounds clamping
status: done
priority: normal
depends_on: []
blocks: []
claimed_by: a975
completed_date: 2026-05-05
adr_impact: [ADR-007]
linked_debt: []
linked_adr: [ADR-007]
created: 2026-05-03
updated: 2026-05-05
---

# T-E032: Camera Bounds Clamping

Clamp camera panning so the engine cannot drift into empty space beyond the map
bounding box.

## What to Do

1. Compute world-space map extents from the live hex grid
2. Clamp the camera target during pan updates to those extents
3. Preserve zoom-to-fit behavior by clamping pan only, not zoom

## Acceptance Criteria

- Camera cannot be dragged beyond the map edges
- Zoom-to-fit still works correctly
- Clamping feels smooth without visible snapping or jitter

## Result

- Switched viewport bounds calculation to the live hex grid data instead of a
  fixed rectangle assumption
- Added per-frame target clamping that corrects both the camera target and
  camera position together, avoiding jitter while preserving zoom distance
