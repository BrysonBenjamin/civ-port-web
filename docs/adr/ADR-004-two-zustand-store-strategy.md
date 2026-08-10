# ADR-004: Two Zustand Store Strategy
**Date**: 2026-04-26
**Status**: Accepted

## Context

The portal needs Zustand state for two fundamentally different concerns:

1. **Game logic** — the hex map, unit positions, player treasuries, turn counter.
   These update at most once per player action; React re-renders must fire to
   keep the HUD and 2D canvas in sync.

2. **Camera and rendering** — the Three.js camera position, zoom level, the
   currently hovered mesh ID, and selection hover states. These update at 60 fps
   inside `useFrame`, driven by the render loop — triggering React re-renders
   would be catastrophic for performance.

A single store would either:
- Force camera state through React's render cycle (unacceptable performance), or
- Prevent game logic updates from re-rendering the HUD (incorrect behaviour).

## Decision

Two separate Zustand stores coexist in `apps/portal/src/store/`:

### `useGameStore.ts` — The Logic Store (the source of truth)

Holds `GameState` from `@civ/logic` and bridges the pure engine to React:

```typescript
interface GameStore {
  state: GameState;
  selectedUnitId: string | null;
  dispatch: (command: Command) => void;   // → produceNextState
  selectUnit: (unitId: string | null) => void;
  resetGame: () => void;
}
```

- All mutations go through `dispatch(command)` → `produceNextState()`.
- State is always a fresh `GameState` object (immutable).
- React components subscribe to this store for HUD data.
- Validated renderer picks enter through `pickHex()`, which updates portal UI
  selection only. It resolves friendly stacks, targets, and inspectable units
  deterministically but never mutates `GameState` or dispatches a command by
  itself.
- Production `/play` HUD components subscribe directly to narrow
  `useGameStore` selectors for turn, player, yields, map, selection, cities,
  and units. Buttons dispatch typed commands through the store; decorative
  placeholder state must not be maintained beside the logic bridge.

### `gameStore.ts` — The Camera/Entity Store (rendering only)

Holds rendering state that updates inside the Three.js render loop:

```typescript
interface GameStore {
  entities: GameEntity[];
  selectedEntityId: string | null;
  cameraState: CameraState;  // ← written directly in useFrame, bypasses React
}
```

- `cameraState` is **mutably written** in `useFrame` to avoid React reconciliation.
- This store does not dictate game rules; it only reflects them.

### The Rule

> Never write game logic into the camera store. Never put camera/render state
> into the logic store.

The camera store "follows" the logic store but never drives it.

## Consequences

**Easier:**
- Camera updates at 60 fps with zero React re-renders.
- Game logic updates trigger HUD re-renders exactly as expected.
- The two stores can be maintained, tested, and understood independently.

**Harder:**
- Two stores with identical names (`useGameStore` exported from different files)
  are a source of confusion. Importing from the wrong file is a silent bug.
  Always import `useGameStore` from `@/store/useGameStore` (logic) not
  `@/store/gameStore` (camera).
- Synchronising the two stores (e.g., when a unit moves, update both the
  `GameState.units` and the rendered `entities`) requires explicit coordination
  in the component layer.
