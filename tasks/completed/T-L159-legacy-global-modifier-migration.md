---
id: T-L159
domain: logic
title: Migrate remaining legacy globalModifiers paths toward the active modifier architecture
status: done
task_type: stabilization
priority: normal
parent_epic: T-L154
delivery_wave: wave-4
depends_on: [T-L158]
blocks: [T-L160]
claimed_by: claude/plan-epic-architecture-6rKAs
verification_surface: logic economy and progression snapshot tests covering modifier-driven behavior
linked_debt: []
linked_adr: [ADR-001, ADR-011, ADR-014]
created: 2026-05-20
updated: 2026-05-20
---

# T-L159: Legacy globalModifiers Migration

Continue the move away from legacy global modifier paths so scene-relevant rule
changes flow through the newer modifier architecture.

## Scope

- Inventory remaining consumers of `globalModifiers`
- Migrate those reads toward `activeModifiers` or the next canonical modifier
  path
- Keep the migration focused on snapshot clarity and rule ownership rather than
  on implementing new modifier content
- Avoid breaking current portal and engine consumption surfaces during the
  migration

## Relevant Files

- `packages/logic/src/types.ts`
- `packages/logic/src/systems/economy/`
- `packages/logic/src/modifiers/`

## Acceptance Criteria

- Remaining legacy modifier reads are materially reduced
- Scene-relevant logic paths prefer the active modifier architecture
- Downstream consumers still receive stable snapshot shapes or explicitly
  coordinated replacements

