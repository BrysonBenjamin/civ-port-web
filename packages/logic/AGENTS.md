# Logic Package Agent Context — `packages/logic`

Pure TypeScript headless state machine. No browser APIs, no React, no `Math.random()`. Entry point: `produceNextState(state, command) => GameState`.

## Dev & Test

```bash
cd packages/logic && pnpm test       # Vitest — 45 tests (Sprints 1.1–1.3)
pnpm typecheck                        # from repo root
```

## Hard Rules (ADR-Enforced)

| Rule | Source |
| :--- | :--- |
| **No `Math.random()`** — use `PRNG.nextRandom(state.randomSeed)` from `utils/prng.ts` | ADR-001 |
| **No mutation** — all state transitions use spread operators; `perform()` always returns new state | ADR-001 |
| **No browser APIs, no React, no system clock** | ADR-001 |
| **`state/store.ts` is frozen** — never add inline action logic there | ADR-002 |
| **Actions must never call systems directly** | ADR-001 / pipeline |
| **New constants** go in `constants/index.ts`, not inline literals | ADR-001 |

## Adding an Action

1. Add the `Command` variant to `src/types.ts`
2. Create `src/actions/handlers/myAction.ts` implementing `GameAction<MyCommand>`
3. Register in `src/actions/registry.ts`

## Adding a System

1. Create `src/systems/mySystem.ts` exporting `(state: GameState) => GameState`
2. Add to `SYSTEM_PIPELINE` in `src/systems/pipeline.ts`

## Key Files

| File | Role |
| :--- | :--- |
| `src/state/store.ts` | `produceNextState(state, command)` — the single entry point |
| `src/types.ts` | All 6 GDS layers: World / Entity / Player / Meta / Command / Action |
| `src/session/` | Pack-bound session, full replay log, and versioned save/restore boundary |
| `src/rules/runtimeBinding.ts` | Strict compiled-content projection used by runtime bootstrap |
| `src/actions/registry.ts` | Command string → `GameAction` handler mapping |
| `src/systems/pipeline.ts` | `SYSTEM_PIPELINE` — systems run in order at `END_TURN` |
| `src/constants/index.ts` | `TERRAIN_MOVE_COST`, `XP_PER_ATTACK`, `HEAL_PER_TURN`, etc. |
| `src/utils/hexMath.ts` | `hexDistance`, `hexNeighbours`, `hexRing`, `hexArea`, `isAdjacent` |
| `src/utils/prng.ts` | `nextRandom`, `randomInt`, `randomPick` |
| `src/utils/economyMath.ts` | `canAfford`, `deductCost`, `addYield`, `sumYields`, `scaleYields` |
| `src/modifiers/index.ts` | Scaffold only — Effect/Requirement engine (task T-L010) |

## Helper Reference

Always use these instead of reimplementing inline:

```typescript
// Hex math
HexMath.hexDistance(a, b)
HexMath.hexNeighbours(hexId)
HexMath.hexRing(center, radius)
HexMath.isAdjacent(a, b)

// Economy
Economy.canAfford(player, cost)
Economy.deductCost(player, cost)
Economy.addYield(player, yield)

// PRNG (always thread nextSeed through GameState)
const [value, nextSeed] = PRNG.nextRandom(state.randomSeed);
```

## New Ideas

Append discoveries and improvement ideas to `backlog/logic.md` — see `docs/management/AGENTS.md` for the backlog item format. A routine converts pending items to task files daily.

## Modifier Backlog

~277 modifier/trigger IDs are catalogued in `@docs/management/TODO_custom_modifiers.md`. **Do not implement individual modifiers until T-L010 (modifiers engine) is complete.** The `modifiers/index.ts` Effect/Requirement engine must be live first.

## Full Pipeline Doc

@docs/architecture/action-system-pipeline.md
