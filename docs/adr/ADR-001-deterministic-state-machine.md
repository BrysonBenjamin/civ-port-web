# ADR-001: Deterministic State Machine Mandate
**Date**: 2026-04-26
**Status**: Accepted

## Context

Game of Civ requires several properties that are notoriously difficult to achieve
in traditional game engines:

- **Replayability** — a game log should reproduce any match exactly.
- **Multiplayer synchronisation** — clients must produce identical state from
  identical inputs without networking the full state tree.
- **LLM-generated mechanics** — AI agents generate code for new actions and
  systems. Non-deterministic code silently breaks invariants.
- **Testability** — pure functions are trivially testable without mocks.

The natural solution is to make every state transition a pure function:
```
(state, command) => newState
```

However, this requires disciplined enforcement. JavaScript's `Math.random()`
and `Date.now()` are invisible side-effects that must be actively prohibited.

## Decision

All game logic in `packages/logic` is a **pure, deterministic state machine**:

1. **No `Math.random()`** — all randomness flows through `utils/prng.ts`
   (Mulberry32 algorithm). The PRNG seed is threaded through
   `GameState.randomSeed` and must be returned in every new state that
   consumes randomness.

2. **No system clocks** — a "Turn" is the only time unit. `Date.now()` and
   `performance.now()` are forbidden inside `packages/logic`.

3. **Immutable state** — all transitions use object spread operators. The
   previous state is never mutated. Every `perform()` and system function
   returns a brand-new `GameState` object.

4. **No side effects** — `packages/logic` has no I/O, no browser APIs, no
   React imports. It is plain TypeScript whose runtime dependencies are limited
   to the internal pure packages `@civ/types`, `@civ/math`, and `@civ/rules`.

The PRNG pattern:
```typescript
const { value, nextSeed } = PRNG.nextRandom(state.randomSeed);
return {
  ...state,
  randomSeed: nextSeed,   // ← always thread the seed forward
  // ...use value for your logic
};
```

## Consequences

**Easier:**
- Full game replays from a log of commands + initial seed.
- Multiplayer can be "lockstep": share only commands, not state.
- All actions and systems are trivially unit-testable with fixture states.
- LLM-generated code that violates determinism is immediately detectable
  via test runs.

**Harder:**
- Any feature that needs randomness requires threading `nextSeed` — easy to
  forget, must be enforced by code review and lint rules.
- Time-based mechanics (cooldowns, real-time events) require translating to
  turn-based equivalents.
- `@civ/logic` cannot consume any library that calls `Math.random()` internally
  without wrapping it.
