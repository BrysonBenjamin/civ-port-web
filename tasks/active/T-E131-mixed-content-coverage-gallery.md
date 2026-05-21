---
id: T-E131
domain: engine
title: Build the mixed-content coverage gallery for coexistence review
status: todo
task_type: foundation
priority: normal
parent_epic: T-E122
delivery_wave: wave-2
depends_on: [T-E102, T-E103, T-E105, T-E106, T-E130]
blocks: []
claimed_by: null
verification_surface: sandbox mixed-content gallery routes covering feature, resource, improvement, and settlement coexistence
linked_debt: []
linked_adr: [ADR-003, ADR-005, ADR-006, ADR-007]
created: 2026-05-20
updated: 2026-05-20
---

# T-E131: Mixed-Content Coverage Gallery

Create the audit surface that proves the engine can render multiple gameplay
content families together without visual collisions or unclear state.

## Scope

- Build fixture scenes that combine features, resources, improvements, yields,
  and settlement cues on the same map slices
- Exercise suppression and coexistence cases such as woods-plus-improvement,
  coast-plus-resource, and owned-border-plus-city-center
- Use the gallery as the final manual audit surface for the E122 coverage epic
- Keep the gallery reusable by fixture and QA tasks under `T-E123`

## Relevant Files

- `apps/engine/src/environments/sandbox/scenarios/index.ts`
- `apps/engine/src/ClutterInstanced.tsx`
- `apps/engine/src/LowPolySceneProps.tsx`

## Acceptance Criteria

- The engine has a stable mixed-content gallery covering the main coexistence
  cases
- Feature, resource, improvement, billboard, and settlement layers remain
  readable together
- The gallery can be reused by manual QA and future regression review

