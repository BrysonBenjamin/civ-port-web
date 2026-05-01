---
id: T-E106
domain: engine
title: Add camera-facing yield and resource billboard overlays
status: blocked
priority: normal
depends_on: [T-L101]
blocks: []
claimed_by: null
linked_debt: []
linked_adr: [ADR-003, ADR-005, ADR-006]
created: 2026-04-30
updated: 2026-04-30
---

# T-E106: Yield & Resource Billboard System

Render toggleable 2D tile overlays for yields and resource categories using an
instanced, camera-facing quad path.

## Blocked By

Yield data already exists, but resource-category icons depend on a fuller
shared resource taxonomy. `T-L101` should land first so the overlay contract is
not engine-specific.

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

