---
id: T-L012
domain: logic
title: Tech tree scaffold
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

# T-L012: Tech Tree Scaffold

Closed as satisfied by the existing progression stack: `TechNode` blueprints,
player-scoped science progress, the `SET_RESEARCH` action, and
`packages/logic/tests/progression.test.ts` already cover the scaffold this
task asked for.

Implement a `TechTree` data structure in `packages/logic/src/types.ts` with
tech nodes (`id`, `cost`, `era`, `prerequisites`, `eurekaCondition`) and add a
`researchTech` command + handler.

## What to Do

1. Add a `TechNode` type and `TechTree` map to `packages/logic/src/types.ts`
2. Add `researchedTechs: Record<string, true>` to `GameState`
3. Create `packages/logic/src/actions/handlers/researchTech.ts` implementing
   `GameAction<ResearchTechCommand>`
4. Register the handler in `packages/logic/src/actions/registry.ts`
5. Deduct science yield cost in the handler and validate prerequisites before
   allowing research

## Acceptance Criteria

- `GameState.researchedTechs` tracks unlocked techs
- Science yield cost is deducted on successful research
- The handler validates prerequisites before allowing research
- `TechNode` includes a `eurekaCondition` field even if evaluation logic starts
  as a stub
