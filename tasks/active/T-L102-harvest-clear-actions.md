---
id: T-L102
domain: logic
title: Add builder harvest and clear actions for features and resources
status: blocked
priority: high
depends_on: [T-L101]
blocks: []
claimed_by: null
linked_debt: []
linked_adr: [ADR-001, ADR-002]
created: 2026-04-30
updated: 2026-04-30
---

# T-L102: Harvest / Clear Action Handlers

Add builder-driven harvest actions that remove features or resources and award
burst yields through the real state model.

## Blocked By

`T-L101` must land first so harvestable feature and resource types are defined
in the shared taxonomy.

## Scope

- Add the required command variants and register new action handlers
- Reuse existing builder-charge and tech-unlock plumbing where possible
- Remove harvested feature/resource state immutably from the tile
- Route burst yields through the actual economy model; do not invent a
  nonexistent per-city stockpile unless a separate ADR introduces one

## Relevant Files

- `packages/logic/src/types.ts`
- `packages/logic/src/actions/registry.ts`
- `packages/logic/src/actions/handlers/improveTile.ts`
- `packages/logic/src/actions/handlers/`
- `packages/logic/src/constants/index.ts`

## Acceptance Criteria

- Harvest actions validate charges, ownership, and prerequisites
- Tile feature/resource state is removed immutably on success
- Burst-yield routing is implemented against real player/city state
- Tests cover at least one feature-clear and one resource-harvest path

