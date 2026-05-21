---
id: T-E127
domain: engine
title: Tighten fog, visibility, ownership, and border contrast rules
status: todo
task_type: coverage
priority: high
parent_epic: T-E121
delivery_wave: wave-2
depends_on: [T-E125]
blocks: []
claimed_by: null
verification_surface: sandbox fog and ownership scenarios plus /play overlay review at gameplay camera defaults
linked_debt: [D-010]
linked_adr: [ADR-005, ADR-006, ADR-007]
created: 2026-05-20
updated: 2026-05-20
---

# T-E127: Fog, Visibility, Ownership, and Border Contrast

Bring fog-of-war, visibility, and ownership overlays into a clearer shared
contrast language across the supported pack set.

## Scope

- Tune explored-vs-unexplored readability so terrain identity survives beneath
  fog treatment
- Improve ownership border and city-border contrast against terrain and water
- Define overlay-on-terrain rules for conflict cases such as bright coastlines,
  snow, and dark fog states
- Keep the work compatible with the existing lightweight overlay-update path

## Relevant Files

- `apps/engine/src/TileGrid.tsx`
- `apps/engine/src/CityBorderOverlay.tsx`
- `apps/engine/src/environments/sandbox/scenarios/`

## Acceptance Criteria

- Fog and ownership state remain readable in the required pack without washing
  out terrain identity
- Reference packs preserve comparable overlay clarity on the same scenes
- The review closes against the contrast criteria defined by `T-E125`

