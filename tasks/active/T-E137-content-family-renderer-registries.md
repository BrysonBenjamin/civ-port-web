---
id: T-E137
domain: engine
title: Create shared content-family registries for pack-aware rendering
status: todo
task_type: foundation
priority: high
parent_epic: T-E124
delivery_wave: wave-1
depends_on: [T-E136, T-X012]
blocks: [T-E139, T-E141]
claimed_by: null
verification_surface: sandbox mixed-content routes and pack switching across terrain, feature, resource, and improvement families
linked_debt: []
linked_adr: [ADR-005, ADR-006, ADR-007]
created: 2026-05-20
updated: 2026-05-20
---

# T-E137: Content-Family Renderer Registries

Create the reusable registries that map shared gameplay content families onto
pack-specific rendering choices.

## Scope

- Define registries for terrain themes, features, resources, improvements,
  borders, yields, and city cues
- Keep the registry inputs aligned to the active shared taxonomy from `T-X012`
- Avoid duplicating whole rendering pipelines when only content-family mapping
  differs between packs
- Make the registries usable by coverage tasks under `T-E122`

## Relevant Files

- `packages/assets/src/visualPacks.ts`
- `apps/engine/src/ClutterInstanced.tsx`
- `apps/engine/src/LowPolySceneProps.tsx`

## Acceptance Criteria

- Shared gameplay content families map through explicit pack-aware registries
- Coverage tasks can add content without inventing new ad hoc routing seams
- Registry ownership is clear enough to support future packs with limited file
  touch points

