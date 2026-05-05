---
id: T-L013
domain: logic
title: Civic tree scaffold
status: done
priority: high
depends_on: []
blocks: []
claimed_by: codex/t-l012-t-l013-t-p012
completed_date: 2026-05-04
adr_impact: [ADR-001, ADR-002]
linked_debt: []
linked_adr: [ADR-001, ADR-002]
created: 2026-05-03
updated: 2026-05-04
---

# T-L013: Civic Tree Scaffold

Closed as satisfied by the existing progression stack: `CivicNode` blueprints,
player-scoped culture progress, the `SET_RESEARCH` action, and
`packages/logic/tests/progression.test.ts` already cover the scaffold this
task asked for.

Mirror the tech tree with a `CivicTree` and `adoptCivic` command. Civics
unlock policy slots and government tiers.

## What to Do

1. Add a `CivicNode` type and `CivicTree` map to `packages/logic/src/types.ts`
2. Add `adoptedCivics: Record<string, true>` to `GameState`
3. Create `packages/logic/src/actions/handlers/adoptCivic.ts` implementing
   `GameAction<AdoptCivicCommand>`
4. Register the handler in `packages/logic/src/actions/registry.ts`
5. Model inspiration progress in the type layer so civic unlock logic can
   evolve without reshaping state again

## Acceptance Criteria

- `GameState.adoptedCivics` tracks civic progression
- `CivicNode` includes an inspiration-condition field
- Policy-slot unlocks and government-tier gates are represented in the type
  layer, even if the first implementation ships with logic stubs
