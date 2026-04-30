---
id: T-E019
domain: engine
title: Unit mesh instanced rendering in UnitManager.tsx
status: done
priority: high
completed_date: 2026-04-29
adr_impact: [ADR-006, ADR-007]
linked_debt: []
linked_adr: [ADR-006, ADR-007]
created: 2026-04-29
updated: 2026-04-29
---

# T-E019: Unit Mesh Instanced Rendering

Replaced the per-unit mesh path in `apps/engine/src/entities/UnitManager.tsx`
with grouped `instancedMesh` rendering that preserves the engine's existing
TSL material model and axial world-positioning rules.

## Result

- Grouped incoming engine `Unit[]` entries by `type_id` inside `UnitManager`
- Removed the standalone `EngineUnit` component and render-time `.map()` over
  one mesh per unit
- Added one `instancedMesh` per unit-type bucket with a shared
  `MeshStandardNodeMaterial`
- Preserved the existing TSL fresnel/rim-light treatment on unit materials
- Moved world-position resolution to a manager-level `useFrame` loop using
  `axialToWorld()` plus the same terrain-height sampling pattern as before
- Replaced per-mesh position lerping with persistent per-instance `Vector3`
  state and `setMatrixAt()` updates
- Marked `instanceMatrix.needsUpdate = true` every frame so interpolated
  movement reaches the GPU

## Acceptance Criteria Met

- Units now render as `instancedMesh` batches rather than one draw call per unit
- Bucketing is keyed by `type_id`, with a fallback bucket for defensive safety
- Materials remain TSL/WebGPU-native; no GLSL `ShaderMaterial` path was added
- Unit interpolation still eases toward the latest target hex instead of
  snapping instantly
- Hex world placement still follows the shared flat-top axial projection rules

## Notes

The main implementation detail was keeping interpolation quality while moving
to instancing. The final path stores current positions per bucket and updates
instance matrices directly, which preserves the old motion feel without keeping
one scene node per unit.
