# ADR-013: Deterministic Event Bus & Eureka Listener System
**Date**: 2026-04-27
**Status**: Proposed

## Context

Actions in the logic engine are isolated by design — `MoveAction` knows nothing
about `AttackAction`, and neither knows about progression systems. This
isolation is the engine's greatest strength, but it creates a problem:

> *How can an atomic state change (e.g., BUILD_IMPROVEMENT) passively trigger a
> game-wide check (e.g., "Does this fulfill the Masonry Eureka?") without
> hardcoding progression logic into the tile improvement handler?*

The naive solution — checking every Eureka inside every action's `perform()` —
violates the Open/Closed Principle: adding a new Eureka would require modifying
existing action handlers. That is the same anti-pattern ADR-002 solved for
command routing.

The correct solution is an **event bus**: actions emit events; systems listen.
However, three hard constraints shape the design:

1. **Strict determinism** — listeners must execute in the same order on every
   client. `Set` and `Map` iteration order is technically implementation-defined
   and must not be relied upon.
2. **Serialization safety** — `GameState` must remain 100% JSON-serializable.
   Function references and active listener callbacks must never enter the state
   tree.
3. **Immutability** — listeners that modify state must return a new `GameState`
   (spread pattern), never mutate the previous state.

---

## Options Analysed

### Option A — In-State Event Queue (deferred processing)

Store a `pendingEvents: GameEvent[]` list inside `GameState`. Action handlers
append events to the queue; end-of-turn systems drain it.

| Property | Assessment |
|----------|------------|
| Serializable | ✅ Events are plain data |
| Deterministic | ✅ Queue is an ordered array |
| Immediate feedback | ❌ Eureka fires at end-of-turn, not at the triggering action |
| State complexity | ❌ Grows GameState; requires a drain-and-clear pattern |

Rejected: Eurekas must trigger immediately at the point of the action, not one
full turn later. Deferring them breaks the expected game feel and makes tests
harder to reason about.

---

### Option B — State-Embedded Listener Descriptors

Store listener configurations as serializable data records in `GameState`. The
engine interprets them via a switch/case dispatcher.

| Property | Assessment |
|----------|------------|
| Serializable | ✅ Pure data |
| Deterministic | ✅ Ordered array |
| Extensible | ❌ Every new event type requires a new interpreter branch |
| LLM safety | ❌ Interpreter is a growing switch statement (same failure as ADR-002's command router) |

Rejected: Reintroduces the switch-statement anti-pattern inside the engine
itself.

---

### Option C — Runtime Singleton Bus + Static Blueprint Conditions ✅ *chosen*

The event bus is a **module-level singleton** (never stored in `GameState`),
following the same pattern as `ActionRegistry` (ADR-002). Listeners are
registered by calling `setupEventBus()` once at application/test startup.
`GameState` stores only the serializable *outcomes* of events (e.g.,
`player.unlockedEurekas: string[]`).

| Property | Assessment |
|----------|------------|
| Serializable | ✅ No functions in state |
| Deterministic | ✅ Explicit ordered-array storage (no Set/Map iteration) |
| Immediate feedback | ✅ Dispatch happens inside `action.perform()` |
| Extensible | ✅ New Eureka = new entry in blueprint dictionary, zero handler changes |
| Testable | ✅ `resetBus()` + explicit `setupEventBus()` per test |

---

## Decision

**Option C: Runtime Singleton Bus + Static Blueprint Conditions.**

---

## Design

### 1. Determinism Guarantee: Ordered-Array Listener Store

```typescript
// NOT: new Map() or new Set() — iteration order must never be assumed
const listenerStore: Record<string, Array<EventListener<GameEvent>>> = {};
```

Listeners for each event type are stored as a plain JavaScript array. Array
ordering is insertion-order by specification. All listener registrations occur
inside a single `setupEventBus()` function in explicit, source-code-visible
order:

```typescript
export function setupEventBus(): void {
  reset();                        // clear any prior registrations
  registerEurekaListeners();      // line 1 — always first
  // registerInspirationListeners(); line 2 — always second (when added)
}
```

The call order inside `setupEventBus()` is the canonical execution order. No
magic, no dynamic ordering, no runtime sorting. Listeners are invoked via
`Array.reduce()`, which is strictly left-to-right.

### 2. The Bus Module (`events/bus.ts`)

```
exports:
  register(type, listener)   — append listener to type's array
  dispatch(event, state)     — run all matching listeners left-to-right, chain state
  setupEventBus()            — register all built-in listeners in explicit order
  reset()                    — clear all listeners (tests only)
```

`dispatch(event, state) => GameState` — the return value is the state after ALL
matching listeners have been applied. Each listener receives the output of the
previous, forming a pure pipeline:

```typescript
return listeners.reduce((s, handler) => handler(event, s), state);
```

### 3. Event Payload Types

Event payloads are plain, serializable data objects — no functions, no class
instances. Every payload includes `playerId` (the actor) for listener scope
checking:

```typescript
type GameEvent =
  | { readonly type: "TILE_IMPROVED";   readonly playerId: string; readonly improvementType: string; readonly hexId: string }
  | { readonly type: "UNIT_KILLED";     readonly playerId: string; readonly unitTypeId: string }
  | { readonly type: "CITY_FOUNDED";    readonly playerId: string; readonly cityId: string }
  | { readonly type: "COMBAT_WON";      readonly playerId: string; readonly unitTypeId: string };
```

### 4. Dispatch Site: Inside `action.perform()`

Action handlers that emit events call `dispatch()` at the END of `perform()`,
after producing the new state. The handler returns the result of `dispatch()`:

```typescript
// In BuildImprovementAction.perform():
const newState = { ...state, map: updatedMap, ... };
return eventBus.dispatch(
  { type: "TILE_IMPROVED", playerId: unit.owner_id, improvementType: params.improvement_type, hexId: params.hex_id },
  newState,
);
```

`store.ts` remains unchanged — it calls `action.perform()` and returns its
result, unaware that an event may have triggered further state changes inside.

**Why dispatch inside `perform()` rather than in `store.ts` after `perform()`?**

The action handler is the only site with specific knowledge about *what kind*
of event to emit. `store.ts` knows only the command type, not the semantic
payload (improvement type, unit type, etc.). Placing dispatch inside `perform()`
avoids a second dispatch-derivation layer in `store.ts` and keeps the
event semantic close to its cause.

### 5. Eureka Blueprint Shape

Eureka definitions are static constants (not in `GameState`). The `condition`
field is a pure function (`payload` only — no external state capture):

```typescript
interface EurekaBlueprint {
  readonly id:           string;
  readonly name:         string;
  readonly triggerEvent: string;         // event type string
  readonly condition:    (payload: GameEvent) => boolean;
  readonly reward:       EurekaReward;
}

interface EurekaReward {
  readonly type:    "EUREKA_BOOST";
  readonly techId:  string;
  readonly percent: number;              // e.g. 40 for +40% progress
}
```

The `condition` function is pure and referentially transparent — it reads only
the payload argument, never closing over external mutable state.

### 6. State Integration: `player.unlockedEurekas`

Only the list of unlocked Eureka IDs lives in `GameState`:

```typescript
// Added to Player:
readonly unlockedEurekas: readonly string[];   // e.g. ["MASONRY", "WRITING"]
```

The listener checks this array to avoid double-awarding the same Eureka. When
a Eureka triggers, the listener returns a new state with the player's
`unlockedEurekas` array extended — a plain array spread, no mutation.

### 7. Bus Initialization Protocol

```
Application start / Test setup:
  import { setupEventBus } from "./events/bus";
  setupEventBus();   ← must be called before the first produceNextState

Test teardown (optional):
  import { reset } from "./events/bus";
  reset();           ← remove all listeners for isolation
```

`setupEventBus()` is idempotent when called with a prior `reset()` — it can
be called once at the top of a test file or inside `beforeEach()`.

---

## Consequences

**Easier:**
- New Eureka mechanics are a single entry in the blueprint dictionary — zero
  handler code changes required.
- Listeners are trivially testable: set up a fixture state, dispatch an event,
  assert the new state.
- `store.ts` stays frozen — no changes needed.
- The bus can be completely replaced for testing without affecting game logic.

**Harder:**
- Action handlers that emit events now have an import dependency on `events/bus`.
  This is a deliberate, documented coupling (actions opt in to event emission).
- `setupEventBus()` must be called before any `produceNextState` call that could
  trigger an event. If forgotten in a test, no listeners fire — silent failure.
  Mitigation: the bus logs a warning if `dispatch()` is called before setup.
- The `condition` field on `EurekaBlueprint` is a function — it cannot be
  serialized or transmitted over a network. Blueprints are static source code,
  never transmitted. The **outcomes** (unlocked Eureka IDs) are serialized.

## Files To Be Created / Modified

| File | Change |
|------|--------|
| `packages/logic/src/events/bus.ts` | New: singleton bus, typed event union, `setupEventBus`, `reset` |
| `packages/logic/src/events/events.ts` | New: `GameEvent` discriminated union type |
| `packages/logic/src/systems/progression/eurekaListener.ts` | New: Eureka blueprints + listener registration |
| `packages/logic/src/types.ts` | Add `unlockedEurekas` to `Player` |
| `packages/logic/src/actions/handlers/buildImprovement.ts` | Inject `eventBus.dispatch()` at end of `perform()` |
| `packages/logic/tests/eurekaSystem.test.ts` | New: full integration test |
