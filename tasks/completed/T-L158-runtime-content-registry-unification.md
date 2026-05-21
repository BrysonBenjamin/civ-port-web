---
id: T-L158
domain: logic
title: Unify duplicated runtime and content registries
status: done
task_type: stabilization
priority: high
parent_epic: T-L154
delivery_wave: wave-4
depends_on: [T-X012]
blocks: [T-L159, T-L160]
claimed_by: claude/plan-epic-architecture-6rKAs
verification_surface: logic registry lookups and snapshot consumers across units, techs, civics, and modifiers
linked_debt: []
linked_adr: [ADR-001, ADR-011, ADR-013, ADR-014]
created: 2026-05-20
updated: 2026-05-20
---

# T-L158: Runtime and Content Registry Unification

Reduce the number of competing sources of truth that the portal and engine can
observe through logic snapshots.

## Scope

- Inventory duplicated runtime-vs-blueprint registries for units, techs,
  civics, and modifiers
- Choose the canonical runtime ownership model for each family
- Preserve snapshot clarity for downstream consumers while removing redundant
  parallel definitions
- Coordinate with the active shared taxonomy work where data families overlap

## Relevant Files

- `packages/logic/src/types.ts`
- `packages/logic/src/blueprints/`
- `packages/logic/src/modifiers/`

## Acceptance Criteria

- Core content families have clearer canonical ownership inside logic
- Snapshot consumers do not need to guess between parallel registries
- Later modifier and audit work can build on the unified runtime model

