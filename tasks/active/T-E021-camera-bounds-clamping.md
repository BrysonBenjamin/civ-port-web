---
id: T-E021
domain: engine
title: Camera bounds clamping
status: todo
priority: normal
depends_on: []
blocks: []
claimed_by: null
linked_debt: []
linked_adr: [ADR-007]
created: 2026-04-30
updated: 2026-04-30
---

# T-E021: Camera Bounds Clamping

Clamp camera pan so it cannot move beyond the map bounding box (derived from the hex grid extents in `generateMapBuffer()`).

## What to Do

1. Compute world-space AABB from the hex grid extents after `generateMapBuffer()` runs
2. In the camera pan handler (likely in `CameraControls` or OrbitControls wrapper), clamp target position to the AABB
3. Zoom-to-fit must still work — do not clamp zoom, only pan

## Acceptance Criteria

- Camera cannot be dragged into empty space outside map edges
- Zoom-to-fit still works correctly
- Clamping is smooth (no snapping/jitter at boundaries)
