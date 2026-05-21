---
id: T-L155
domain: logic
title: Move generated counters and transient IDs into GameState
status: done
task_type: stabilization
priority: high
parent_epic: T-L154
delivery_wave: wave-4
depends_on: []
blocks: [T-L160]
claimed_by: claude/plan-epic-architecture-6rKAs
completed_date: 2026-05-21
verification_surface: logic replay fixtures and deterministic snapshot tests for generated entity IDs
linked_debt: []
linked_adr: [ADR-001, ADR-002]
created: 2026-05-20
updated: 2026-05-20
---

# T-L155: GameState-Owned Generated ID Counters

Move remaining generated counters into serialized logic state so replay and
snapshot consumers do not depend on process-local state.

## Scope

- Inventory module-level or implicit generated counters in the logic package
- Move those counters into `GameState` or another serialized state-owned home
- Keep action ownership clear and preserve the pure state-transition model
- Focus on replay safety and deterministic snapshots first

## Relevant Files

- `packages/logic/src/types.ts`
- `packages/logic/src/actions/handlers/`
- `packages/logic/src/state/store.ts`

## Acceptance Criteria

- Generated IDs are reproducible from serialized state alone
- Replaying the same snapshot does not depend on module-local counters
- Portal and engine consumers can trust entity IDs to remain deterministic

