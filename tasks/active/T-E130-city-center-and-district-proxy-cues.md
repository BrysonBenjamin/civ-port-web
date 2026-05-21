---
id: T-E130
domain: engine
title: Add bounded city-center and district-proxy cues for gameplay readability
status: todo
task_type: coverage
priority: high
parent_epic: T-E122
delivery_wave: wave-2
depends_on: [T-X012, T-E136]
blocks: []
claimed_by: null
verification_surface: sandbox settlement fixtures and mixed-content /play scenes with city-state overlays
linked_debt: []
linked_adr: [ADR-005, ADR-006, ADR-007]
created: 2026-05-20
updated: 2026-05-20
---

# T-E130: City-Center and District-Proxy Cues

Add a bounded settlement-representation layer that improves play readability
without committing to full district or building rendering.

## Scope

- Define city-center cues that read clearly across supported packs
- Add bounded district-proxy markers where they materially improve map
  comprehension
- Keep the settlement layer compatible with future pack-aware rendering seams
- Avoid turning this task into a full district simulation or city-builder track

## Relevant Files

- `apps/engine/src/LowPolySceneProps.tsx`
- `apps/engine/src/UnitManager.tsx`
- `apps/engine/src/environments/sandbox/scenarios/`

## Acceptance Criteria

- Settlement cues are readable in gameplay scenes without full district meshes
- The required pack has a clear city-center language and the reference packs
  remain interpretable
- The solution uses reusable pack-aware seams rather than isolated renderer
  branches

