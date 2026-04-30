---
id: T-L012
domain: logic
title: Civic tree scaffold
status: todo
priority: high
depends_on: []
blocks: []
claimed_by: null
linked_debt: []
linked_adr: [ADR-001, ADR-002]
created: 2026-04-30
updated: 2026-04-30
---

# T-L012: Civic Tree Scaffold

Mirror the tech tree with a `CivicTree` and `adoptCivic` command. Civics unlock policy slots and government tiers.

## What to Do

1. Add `CivicNode` type and `CivicTree` map to `packages/logic/src/types.ts`
2. Add `adoptedCivics: Record<string, true>` to `GameState`
3. Create `packages/logic/src/actions/handlers/adoptCivic.ts` implementing `GameAction<AdoptCivicCommand>`
4. Register in `packages/logic/src/actions/registry.ts`
5. Inspiration (eureka equivalent) triggers parallel tracking field on `GameState`

## Acceptance Criteria

- `GameState.adoptedCivics` tracks progress
- Inspiration condition field present on `CivicNode`
- Policy slot unlocks and government tier gates are modelled in the type layer (logic stubs acceptable for initial scaffold)
