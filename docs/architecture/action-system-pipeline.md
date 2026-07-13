# Action-System Pipeline

This document describes the complete flow from a player `Command` to a new
`GameState`, including the end-of-turn Systems pipeline.

## Overview

```
                        ┌─────────────────────────────────────┐
                        │      packages/logic/src/state/      │
                        │           store.ts                  │
                        │                                     │
  Command               │  produceNextState(state, command)   │
  ──────────────────────►                                     │
                        │  ┌─────────────────────────────┐   │
                        │  │  command.type === "END_TURN"?│   │
                        │  └──────────────┬──────────────┘   │
                        │                 │                    │
                   YES  │  ┌──────────────▼──────────────┐   │
                ┌────── │  │   recordAction(state, cmd)   │   │
                │       │  └──────────────┬──────────────┘   │
                │       │                 │                    │
                │       │  ┌──────────────▼──────────────┐   │
                │       │  │     endTurn(state)            │   │
                │       │  │  runSystems(state) →          │   │
                │       │  │    Production → Growth →      │   │
                │       │  │    Healing                    │   │
                │       │  │  advance player index         │   │
                │       │  │  reset unit movement          │   │
                │       │  └──────────────────────────────┘   │
                │       │                                     │
                │       │                                     │
                │   NO  │  ┌──────────────────────────────┐   │
                └──────►│  │  ActionRegistry.getAction()  │   │
                        │  │  (actions/registry.ts)       │   │
                        │  └──────────────┬───────────────┘   │
                        │                 │                    │
                        │  ┌──────────────▼───────────────┐   │
                        │  │  action.validate(state, cmd)  │   │
                        │  │  if !valid → log + return     │   │
                        │  └──────────────┬───────────────┘   │
                        │                 │                    │
                        │  ┌──────────────▼───────────────┐   │
                        │  │  action.perform(state, cmd)   │   │
                        │  │  → new GameState              │   │
                        │  └──────────────────────────────┘   │
                        └─────────────────────────────────────┘
```

## The `produceNextState` Contract

`state/store.ts` guarantees:

1. **Always returns `GameState`** — it never throws. Unknown commands return the
   state unchanged with a log message.
2. **Records history** — every command is appended to `GameState.actionHistory`
   (capped at 50 entries via `MAX_ACTION_HISTORY` in `constants/index.ts`).
3. **Validates before mutating** — `validate()` is called before `perform()`.
   An invalid action returns the state with history recorded but no mutation.
4. **Immutable output** — the returned `GameState` is a new object. The input
   state is never modified.

This file is **frozen by convention** — never add inline action logic here.
All game mechanics live in `actions/handlers/`.

## Player Actions (`actions/handlers/`)

Each action file exports one `GameAction<P>` object:

```typescript
// Template — copy this for new actions
import type { GameAction, MyCommand } from "../../types";
import { HexMath, Economy } from "../../utils";

export const MyAction: GameAction<MyCommand> = {
  id: "MY_COMMAND",

  validate: (state, params) => {
    // Pure checks only. No state changes.
    // Return { valid: false, reason: "..." } on failure.
    return { valid: true };
  },

  perform: (state, params) => {
    // Return a new GameState. Use spread operators.
    // Never call Math.random(). Use PRNG.nextRandom(state.randomSeed).
    return { ...state, /* mutations */ };
  },
};
```

**Adding a new action — checklist:**

1. Add the `Command` variant to `packages/logic/src/types.ts`:
   ```typescript
   export interface MyCommand { readonly type: "MY_COMMAND"; /* params */ }
   // add to Command union:
   export type Command = ... | MyCommand;
   ```
2. Create `packages/logic/src/actions/handlers/myAction.ts` following the template.
3. Register in `packages/logic/src/actions/registry.ts`:
   ```typescript
   import { MyAction } from "./handlers/myAction";
   const registry = { ..., MY_COMMAND: MyAction };
   ```

## The Tag System

`unit.tags: string[]` is an open-ended array of "vibe strings" that modify
`validate` and `perform` behaviour without adding new Command types:

| Tag | Effect |
|-----|--------|
| `berserk_rush` | Bonus movement equal to missing HP fraction |
| `ranged_attack` | Attack range extended from 1 to 2 hexes |
| `double_movement_on_water` | Ocean tiles cost 0.5 movement instead of blocking |
| `ignores_forest_penalty` | Woods / rainforest tiles cost 1 movement instead of 2 |
| `flanking` | +25% attack multiplier |
| `fortified` | +50% defense multiplier |

New tags are added via the `ADD_TAG` command and take effect immediately in
any action or system that checks `unit.tags.includes("tag_name")`.

## The Systems Pipeline (`systems/pipeline.ts`)

On `END_TURN`, `runSystems(state)` runs each system in order, feeding the
output of one system as input to the next:

```
state
  → runProductionSystem       (1)
  → runBorderExpansionSystem  (2)
  → runGrowthSystem           (3)
  → runHealingSystem          (4)
  → runVisibilitySystem       (5)
  → runProgressionSystem      (6)
  → runResourceSystem         (7)
  → runLoyaltySystem          (8)
  → runGrievanceDecaySystem   (9)
  → newState
```

**Current pipeline order:**
1. **`runProductionSystem`** — accumulates city territory yields into the active
   player's treasury via `computeCityYields()`; banks `cultureAccumulated` on
   each city for border expansion next step; applies `Nuclear_Winter` and
   `Golden_Age` global modifiers.
2. **`runBorderExpansionSystem`** — when a city's `cultureAccumulated` crosses
   `CULTURE_BORDER_THRESHOLD_BASE × (territory.length + 1)`, claims the
   highest-yield unclaimed adjacent tile and resets `cultureAccumulated` to 0.
3. **`runGrowthSystem`** — banks net food (`yields.food − population`) on
   `City.foodAccumulated`; fires a population increment when
   `foodAccumulated >= population × FOOD_GROWTH_THRESHOLD_MULTIPLIER`; applies
   `Plague` modifier.
4. **`runHealingSystem`** — restores `HEAL_PER_TURN` HP to the active player's units.
5. **`runVisibilitySystem`** — updates fog-of-war reveal state from unit positions.
6. **`runProgressionSystem`** — advances Science / Culture research trees (ADR-014).
7. **`runResourceSystem`** — strategic resource accumulation and deficit tracking (ADR-016).
8. **`runLoyaltySystem`** — loyalty gradient and rebellion pressure (ADR-017).
9. **`runGrievanceDecaySystem`** — per-player grievance decay and era advancement (ADR-018).

**Adding a new system — checklist:**
1. Create `packages/logic/src/systems/mySystem.ts` exporting
   `(state: GameState) => GameState`.
2. Add it to `SYSTEM_PIPELINE` in `systems/pipeline.ts`.

Systems run automatically at end-of-turn. **Actions must never import or call
systems directly.**

## Global Modifiers

`GameState.globalModifiers: Record<string, boolean | number>` is read by
systems to apply world-level rules. Set via `SET_GLOBAL_MODIFIER` command.

| Key | Type | Effect |
|-----|------|--------|
| `Nuclear_Winter` | `true` | −50% Energy yield in `productionSystem` |
| `Golden_Age` | `true` | +25% Credits yield in `productionSystem` |
| `Plague` | `true` | −1 population per city in `growthSystem` |

New modifiers require no code changes to add — just set the key and have a
system read it.
