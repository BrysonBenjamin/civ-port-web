---
id: T-L011
domain: logic
title: Tech tree scaffold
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

# T-L011: Tech Tree Scaffold

Implement a `TechTree` data structure in `packages/logic/src/types.ts` with tech nodes (id, cost, era, prerequisites, eurekaCondition). Add a `researchTech` command + handler.

## What to Do

1. Add `TechNode` type and `TechTree` map to `packages/logic/src/types.ts`
2. Add `researchedTechs: Record<string, true>` to `GameState`
3. Create `packages/logic/src/actions/handlers/researchTech.ts` implementing `GameAction<ResearchTechCommand>`
4. Register in `packages/logic/src/actions/registry.ts`
5. Deduct science yield cost in the handler; validate prerequisites are met

## Acceptance Criteria

- `GameState.researchedTechs` tracks unlocked techs
- Cost deducted from science yield on successful research
- Handler validates prerequisites before allowing research
- Eureka condition field present on `TechNode` (evaluation logic can be a stub)
