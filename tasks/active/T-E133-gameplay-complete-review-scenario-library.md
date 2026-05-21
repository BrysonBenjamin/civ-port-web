---
id: T-E133
domain: engine
title: Create the gameplay-complete review scenario library
status: todo
task_type: foundation
priority: high
parent_epic: T-E123
delivery_wave: wave-1
depends_on: [T-E132]
blocks: [T-E135]
claimed_by: null
verification_surface: sandbox scenario library for early-game, water-heavy, ownership-heavy, and late-game review scenes
linked_debt: []
linked_adr: [ADR-003, ADR-005, ADR-006, ADR-007]
created: 2026-05-20
updated: 2026-05-20
---

# T-E133: Gameplay-Complete Review Scenario Library

Add larger audit scenes that feel like real play slices rather than isolated
material fixtures.

## Scope

- Build scenario categories for early-game, water-heavy, ownership-heavy, and
  late-game clutter review
- Reuse the shared taxonomy and fixture vocabulary from `T-E132`
- Keep the scenes useful for readability review, content coexistence review,
  and future performance checks
- Avoid tying the library to a single pack or one-off demo look

## Relevant Files

- `apps/engine/src/environments/sandbox/scenarios/index.ts`
- `apps/engine/src/environments/sandbox/scenarios/terrain/`
- `apps/engine/src/environments/sandbox/scenarios/worldgen/`

## Acceptance Criteria

- The sandbox exposes a named library of gameplay-complete review scenes
- The scene categories cover the major visual review surfaces called out in the
  epic
- Later capture and perf tasks can run against the library without redefining
  scene composition

