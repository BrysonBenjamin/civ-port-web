# @civ/logic — Package Roadmap

This document tracks the current state and planned evolution of the `packages/logic` package.

## Current Structure (Implemented)

```
packages/logic/src/
├── index.ts                    ← public barrel
├── types.ts                    ← all 6 GDS type layers
├── actions/
│   ├── registry.ts             ← ActionRegistry (command string → handler)
│   └── handlers/
│       ├── move.ts             ← MOVE_UNIT
│       ├── attack.ts           ← ATTACK
│       ├── foundCity.ts        ← FOUND_CITY
│       ├── buildImprovement.ts ← BUILD_IMPROVEMENT
│       ├── addTag.ts           ← ADD_TAG
│       └── setGlobalModifier.ts← SET_GLOBAL_MODIFIER
├── systems/
│   ├── pipeline.ts             ← SYSTEM_PIPELINE runner
│   ├── healingSystem.ts        ← end-of-turn healing
│   └── economy/
│       ├── productionSystem.ts ← yield accumulation
│       └── growthSystem.ts     ← population changes
├── state/
│   ├── store.ts                ← produceNextState (rigid entry point)
│   ├── gameLoop.ts             ← tick() API surface
│   └── initial.ts              ← STUB (see migration below)
├── modifiers/
│   └── index.ts                ← SCAFFOLD (see Planned below)
├── constants/
│   └── index.ts                ← game balance values
└── utils/
    ├── index.ts
    ├── hexMath.ts              ← hex geometry helpers
    ├── prng.ts                 ← Mulberry32 PRNG
    └── economyMath.ts          ← treasury helpers
```

## Planned Migrations

### 1. Extract Initial State Factory (completed 2026-04-28)

`createInitialState()` and `generateHexMap()` now live in
`packages/logic/src/state/initial.ts`. The portal store imports
`createInitialState()` from `@civ/logic`, and the terrain yield tables live in
`packages/logic/src/constants/index.ts`.

**Completed work:**
1. Moved `generateHexMap()` → `state/initial.ts`
2. Moved `createInitialState()` → `state/initial.ts`
3. Moved yield tables (`BASE_YIELDS`, `FEATURE_YIELD_BONUS`) → `constants/index.ts`
4. Updated `useGameStore.ts` to `import { createInitialState } from "@civ/logic"`

### 2. Implement Modifiers Engine

The `modifiers/` directory is a scaffold. The Civ6-style
Effect/Requirement pattern would allow data-driven rule changes without
touching action or system code.

**Planned interface:**
```typescript
interface Modifier {
  id: string;
  requires: (state: GameState) => boolean;
  effect: (state: GameState) => GameState;
}
```

Systems would call `applyModifiers(state, modifiers)` at the end of each pipeline step.
See `ADR-002-command-registry-pattern.md` for rationale.

### 3. Planned Future Actions

| Command | File | Description |
|---------|------|-------------|
| `RESEARCH_TECH` | `actions/handlers/researchTech.ts` | Tech tree progression |
| `PROPOSE_DEAL` | `actions/handlers/proposeDeal.ts` | Diplomacy deals |
| `OPEN_TRADE_ROUTE` | `actions/handlers/openTradeRoute.ts` | Trade routes |
| `QUEUE_PRODUCTION` | `actions/handlers/queueProduction.ts` | City production queue |

### 4. Planned Future Systems

| System | File | Description |
|--------|------|-------------|
| Visibility | `systems/visibilitySystem.ts` | Fog-of-war calculation |
| Combat resolution | `systems/combatSystem.ts` | Auto-resolve pending combat |
| Tag resolver | `systems/tagResolverSystem.ts` | Pre-process vibe tags |

### 5. Migrate Balance Literals to constants/

Several inline magic numbers remain in action and system files. These should
reference `constants/index.ts` instead:

| File | Literal | Constant |
|------|---------|----------|
| `actions/handlers/attack.ts` | `5` (XP gain) | `XP_PER_ATTACK` |
| `actions/handlers/move.ts` | `2`, `1.5`, `0.5` (costs) | `TERRAIN_MOVE_COST` |
