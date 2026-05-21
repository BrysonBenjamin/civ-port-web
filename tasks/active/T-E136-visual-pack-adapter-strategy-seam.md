---
id: T-E136
domain: engine
title: Extract the visual-pack adapter and strategy seam
status: todo
task_type: foundation
priority: high
parent_epic: T-E124
delivery_wave: wave-1
depends_on: [T-X017, T-X018]
blocks: [T-E130, T-E137, T-E138, T-E139, T-E140]
claimed_by: null
verification_surface: engine typecheck plus sandbox render-profile switching across supported packs
linked_debt: []
linked_adr: [ADR-005, ADR-006, ADR-007]
created: 2026-05-20
updated: 2026-05-20
---

# T-E136: Visual-Pack Adapter and Strategy Seam

Introduce the core seam that lets pack-aware rendering grow without spreading
condition-heavy profile branching across the engine.

## Scope

- Define where pack-global decisions live versus content-pass-local overrides
- Extract a stable adapter or strategy layer from scattered render-profile
  branching
- Keep the engine display-only while making the seam usable by terrain,
  overlays, clutter, and settlement cues
- Avoid a design that forces each new pack to touch every renderer file

## Relevant Files

- `apps/engine/src/environments/shared/renderProfiles.ts`
- `apps/engine/src/TileGrid.tsx`
- `packages/assets/src/visualPacks.ts`

## Acceptance Criteria

- Pack-aware rendering behavior can be routed through a shared seam rather than
  repeated direct profile checks
- The supported packs still switch correctly in sandbox and `/play`
- Downstream architecture tasks can build on the seam without redefining its
  ownership model

