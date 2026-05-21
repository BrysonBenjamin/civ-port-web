---
id: T-E139
domain: engine
title: Define pack support semantics and override rules
status: todo
task_type: foundation
priority: high
parent_epic: T-E124
delivery_wave: wave-1
depends_on: [T-E136, T-E137, T-E138]
blocks: [T-E140, T-E141]
claimed_by: null
verification_surface: visual pack manifest review and sandbox comparison routes across required, reference, and experimental packs
linked_debt: []
linked_adr: [ADR-005, ADR-006, ADR-007]
created: 2026-05-20
updated: 2026-05-20
---

# T-E139: Pack Support Semantics and Override Rules

Define the support contract for required, reference, and experimental packs so
coverage and QA tasks know what each tier is expected to prove.

## Scope

- Clarify what behavior belongs to required, reference, and experimental pack
  tiers
- Define how pack-specific overrides are expressed for terrain, overlays,
  content props, yields, and settlement cues
- Keep the semantics aligned to `packages/assets/src/visualPacks.ts`
- Make the rules concrete enough that coverage and QA tasks can consume them
  directly

## Relevant Files

- `packages/assets/src/visualPacks.ts`
- `apps/engine/src/environments/shared/renderProfiles.ts`
- `tasks/active/T-E124-scalable-visual-pack-architecture-epic.md`

## Acceptance Criteria

- Pack support tiers have explicit semantics and override rules
- Required, reference, and experimental expectations are clear enough for
  renderer and QA tasks to share one mental model
- The semantics reuse the existing visual-pack manifest instead of redefining
  pack taxonomy elsewhere

