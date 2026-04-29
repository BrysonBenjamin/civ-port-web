---
id: T-L010
domain: logic
title: Scaffold modifiers/index.ts into a real Effect/Requirement engine
status: done
priority: normal
linked_debt: [D-002]
linked_adr: [ADR-002]
created: 2026-04-27
completed_date: 2026-04-28
updated: 2026-04-28
---

# T-L010: Implement Modifiers Effect/Requirement Engine

Replace the empty `packages/logic/src/modifiers/index.ts` scaffold with a real data-driven Effect/Requirement engine inspired by Civ6's modifier system.

## Result

The modifier subsystem now has a complete state-application layer on top of the existing stat resolver.

- Added a data-driven modifier registry in `packages/logic/src/modifiers/registry.ts`
- Added `applyModifiers(state, scope)` in `packages/logic/src/modifiers/apply.ts`
- Extended modifier scope support for unit classes and source metadata in `packages/logic/src/modifiers/types.ts`
- Wired modifier refresh into the end-turn pipeline via `packages/logic/src/systems/pipeline.ts`
- Added proof-of-concept support for `MOD_GREAT_ENGINEER_POINTS`, `MOD_GREAT_ENGINEER_POINT_GRANT`, `MOD_POWERED_PRODUCTION_BONUS`, and `MOD_UNIT_COMBAT_EXPERIENCE_MELEE_RANGED`
- Added focused coverage in `packages/logic/tests/modifierApplication.test.ts`

## Why

~277 planned modifier IDs are catalogued in `docs/management/TODO_custom_modifiers.md`. None can be implemented until this engine exists. The modifier engine is the gate for all Civ6-style policy, wonder, and building bonuses.

## Design Intent

- **Effect**: a typed yield/stat change with a magnitude and target scope (unit, city, civilization, global)
- **Requirement**: a predicate on GameState that must be true for an Effect to apply
- **Modifier**: an Effect + zero or more Requirements
- **Modifier registry**: `Record<ModifierId, Modifier>` — data-driven, no switch statements

## Acceptance Criteria

- `applyModifiers(state: GameState, scope: ModifierScope): GameState` exported from `modifiers/index.ts`
- At least 3 modifier IDs implemented as proof-of-concept
- Tests written for modifier application and requirement checking
- Modifier mounting is centralized in the end-turn pipeline rather than individual actions/systems

## Notes

This closes the engine-scaffold gap and leaves the remaining backlog as incremental registry expansion for the larger modifier catalog.
