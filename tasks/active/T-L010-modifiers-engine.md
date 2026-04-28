---
id: T-L010
domain: logic
title: Scaffold modifiers/index.ts into a real Effect/Requirement engine
status: todo
priority: normal
depends_on: []
blocks: []
claimed_by: null
linked_debt: [D-002]
linked_adr: [ADR-002]
created: 2026-04-27
updated: 2026-04-28
---

# T-L010: Implement Modifiers Effect/Requirement Engine

Replace the empty `packages/logic/src/modifiers/index.ts` scaffold with a real data-driven Effect/Requirement engine inspired by Civ6's modifier system.

## Why

~277 planned modifier IDs are catalogued in `docs/management/TODO_custom_modifiers.md`. None can be implemented until this engine exists. The modifier engine is the gate for all Civ6-style policy, wonder, and building bonuses.

## Design Intent

- **Effect**: a typed yield/stat change with a magnitude and target scope (unit, city, civilization, global)
- **Requirement**: a predicate on GameState that must be true for an Effect to apply
- **Modifier**: an Effect + zero or more Requirements
- **Modifier registry**: `Record<ModifierId, Modifier>` — data-driven, no switch statements

## Acceptance Criteria

- `applyModifiers(state: GameState, scope: ModifierScope): GameState` exported from `modifiers/index.ts`
- At least 3 modifier IDs implemented as proof-of-concept (e.g., `MOD_GREAT_ENGINEER_POINTS`, `MOD_POWERED_PRODUCTION_BONUS`, `MOD_UNIT_COMBAT_EXPERIENCE_MELEE_RANGED`)
- Tests written for modifier application and requirement checking
- No action or system code imports modifier logic directly — modifiers are applied by the production system pipeline

## Notes

Priority order from `TODO_custom_modifiers.md`: Charge Systems → Movement Overrides → Aura Systems → Regional Yields → Eureka/Inspiration Triggers.
