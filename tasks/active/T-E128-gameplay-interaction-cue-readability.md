---
id: T-E128
domain: engine
title: Improve hover, selection, focus, and interaction cue readability
status: todo
task_type: coverage
priority: high
parent_epic: T-E121
delivery_wave: wave-2
depends_on: [T-E125]
blocks: []
claimed_by: null
verification_surface: sandbox interaction review routes and default /play camera and selection flows
linked_debt: []
linked_adr: [ADR-003, ADR-005, ADR-006, ADR-007]
created: 2026-05-20
updated: 2026-05-20
---

# T-E128: Interaction Cue Readability

Improve the engine-side interaction language so hover, selection, and focus
states read instantly at normal play zoom levels.

## Scope

- Review selection, hover, and focus rings against varied terrain and fog
  states
- Improve interaction cue scale, color, and layering for the default `/play`
  camera distance
- Keep unit, tile, and city interaction cues consistent with the low-poly demo
  visual language
- Validate the same flows across the comparison pack set

## Relevant Files

- `apps/engine/src/environments/shared/EngineViewport.tsx`
- `apps/engine/src/systems/InputManager.tsx`
- `apps/engine/src/TileGrid.tsx`

## Acceptance Criteria

- Selection and focus cues remain readable on the supported fixture routes
- Default `/play` interaction states do not require zooming in to understand
- The review closes against the interaction criteria defined by `T-E125`

