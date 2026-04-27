# ADR-002: Command Registry Pattern & Logic Package Structure
**Date**: 2026-04-26
**Status**: Accepted

## Context

The state manager routes player commands to the logic that handles them. The
naive approach is a large `switch` statement in `stateManager.ts`:

```typescript
switch (command.type) {
  case "MOVE_UNIT": return handleMove(state, command);
  case "FOUND_CITY": return handleFoundCity(state, command);
  // ...
}
```

This has two problems:
1. **Coupling** — every new action requires modifying the central router. A
   developer (or LLM agent) implementing a new mechanic must touch the
   dispatcher, which is a high-risk file.
2. **LLM safety** — AI agents that generate new actions may incorrectly modify
   the router, breaking unrelated commands.

Additionally, as the number of actions grew, the flat `src/engine/` layout
became hard to navigate: actions, systems, helpers, and types were mixed at the
same depth with no organisational signal.

## Decision

### 1. The Action Registry Pattern

Every action is a `GameAction<P>` object with three fields:

```typescript
interface GameAction<P extends { type: string }> {
  readonly id: P["type"];                                    // command discriminant
  readonly validate: (state, params) => ValidationResult;   // pure pre-check
  readonly perform: (state, params) => GameState;            // pure mutation
}
```

Actions register themselves in `actions/registry.ts`:

```typescript
const registry: Record<string, GameAction<any>> = {
  MOVE_UNIT:          MoveAction,
  FOUND_CITY:         FoundCityAction,
  ATTACK:             AttackAction,
  BUILD_IMPROVEMENT:  BuildImprovementAction,
  ADD_TAG:            AddTagAction,
  SET_GLOBAL_MODIFIER: SetGlobalModifierAction,
};
```

`state/store.ts` (`produceNextState`) is **frozen** — it only calls
`getAction(command.type)` and never contains action logic. Adding a new action
requires only:
1. Create `actions/handlers/MyAction.ts`
2. Add the `Command` variant to `types.ts`
3. Register in `actions/registry.ts`

The `END_TURN` command is the only hard-coded exception: it is a meta-action
that triggers the Systems pipeline rather than a player action, so it is handled
directly in `state/store.ts`.

`registerAction()` is also exported for runtime registration, enabling
modding and vibe-coded mechanic extensions without recompilation.

### 2. Accepted File Layout for `packages/logic`

The package is organised by functional domain rather than a flat engine
directory:

```
packages/logic/src/
├── index.ts              ← public barrel (single import surface)
├── types.ts              ← all 6 GDS layers: World/Entity/Player/Meta/Command/Action
├── actions/
│   ├── registry.ts       ← ActionRegistry
│   └── handlers/         ← one file per player-controlled mechanic
├── systems/
│   ├── pipeline.ts       ← SYSTEM_PIPELINE runner (add new systems here)
│   ├── healingSystem.ts
│   └── economy/
│       ├── productionSystem.ts
│       └── growthSystem.ts
├── state/
│   ├── store.ts          ← produceNextState (rigid — do not modify for new actions)
│   ├── gameLoop.ts       ← tick() API surface
│   └── initial.ts        ← stub (createInitialState migration planned)
├── modifiers/
│   └── index.ts          ← scaffold: Civ6-style Effect/Requirement engine
├── constants/
│   └── index.ts          ← game balance values (movement costs, XP, thresholds)
└── utils/
    ├── index.ts
    ├── hexMath.ts        ← hex geometry helpers
    ├── prng.ts           ← Mulberry32 PRNG
    └── economyMath.ts    ← treasury helpers (canAfford, addYield, etc.)
```

The `modifiers/` directory is a scaffold for a planned Civ6-style
Effect/Requirement engine. See `packages/logic/docs/logic-roadmap.md` for details.

## Consequences

**Easier:**
- New mechanics are isolated: one file per action in `actions/handlers/`.
- `state/store.ts` is stable; LLMs can be instructed never to modify it.
- Runtime `registerAction()` supports vibe-coded mechanic extensions.
- Naming conventions are enforced by directory structure.

**Harder:**
- `END_TURN` exceptionalism must be documented clearly (it is).
- Registry must be kept in sync with `types.ts` — a missing registration
  causes a silent "Unknown command" log instead of a compile error.
