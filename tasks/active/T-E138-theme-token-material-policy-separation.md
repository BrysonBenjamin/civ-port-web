---
id: T-E138
domain: engine
title: Separate theme tokens and material policy from content-pass implementation
status: todo
task_type: foundation
priority: normal
parent_epic: T-E124
delivery_wave: wave-1
depends_on: [T-E136]
blocks: [T-E139]
claimed_by: null
verification_surface: pack switching and sandbox material review across supported themes
linked_debt: []
linked_adr: [ADR-005, ADR-006]
created: 2026-05-20
updated: 2026-05-20
---

# T-E138: Theme Token and Material Policy Separation

Separate pack-level theme decisions from the concrete renderer passes that draw
terrain, clutter, overlays, and unit-adjacent cues.

## Scope

- Move pack-global color, tone, and material policy away from pass-local logic
- Clarify where theme tokens live relative to asset mappings and scene props
- Keep the separation compatible with both the required pack and the reference
  packs
- Avoid forcing future packs to re-implement the same material policy in
  multiple files

## Relevant Files

- `apps/engine/src/TileGrid.tsx`
- `apps/engine/src/LowPolySceneProps.tsx`
- `packages/assets/src/visualPacks.ts`

## Acceptance Criteria

- Theme tokens and material policy live in clear pack-owned seams
- Content-pass implementations consume the policy rather than redefining it
- Support semantics can build on the separation without hidden coupling

