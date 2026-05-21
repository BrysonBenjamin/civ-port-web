---
id: T-E106
domain: engine
title: Add camera-facing yield and resource billboard overlays
status: blocked
task_type: coverage
priority: normal
parent_epic: T-E122
delivery_wave: wave-2
depends_on: [T-X012]
blocks: []
claimed_by: null
verification_surface: sandbox overlay toggles, /play HUD scenes, and mixed-content coverage galleries
linked_debt: []
linked_adr: [ADR-003, ADR-005, ADR-006]
created: 2026-04-30
updated: 2026-05-20
---

# T-E106: Yield & Resource Billboard System

Render toggleable 2D tile overlays for yields and resource categories using an
instanced, camera-facing quad path.

## Blocked By

Yield data already exists, but resource-category overlays depend on the active
`T-X012` taxonomy rollout so the icon and labeling contract does not become
engine-specific.

## Scope

- Add an instanced quad or sprite-atlas billboard system
- Wire a global toggle such as `Y` through the shared engine viewport/input path
- Render tile-yield icons from current tile yields and resource icons from
  shared tile resource state

## Relevant Files

- `apps/engine/src/environments/shared/EngineViewport.tsx`
- `apps/engine/src/systems/InputManager.tsx`
- `apps/engine/src/TileGrid.tsx`
- `packages/types/src/index.ts`

## Acceptance Criteria

- Overlays always face the camera and batch efficiently
- The global toggle works in sandbox, studio, and production paths
- Resource overlays are driven by shared tile taxonomy rather than local engine
  constants
