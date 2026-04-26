# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Monorepo Structure

This is a **pnpm + Turborepo** monorepo for "Game of Civ," a browser-based 4X strategy game.

```
apps/
  engine/     — WebGPU 3D renderer (Vite + React Three Fiber, runs on port 5173)
  portal/     — Next.js 16 marketing/launcher page (runs on port 3000)
packages/
  types/      — Canonical shared types: HexId, Unit, Tile, BaseTerrainType, etc.
  math/       — Shared math: hex↔world coordinate transforms, map buffer generation
  logic/      — Pure TS game engine: state, actions, systems, helpers
  assets/     — Terrain palettes, asset manifests (no browser APIs)
  protocol/   — IPC message types between portal and engine iframes
```

## Commands

```bash
# From repo root (runs portal via Turbo):
pnpm dev            # start @civ/portal (Next.js)
pnpm build          # build all packages + apps
pnpm lint           # lint all packages + apps
pnpm typecheck      # type-check all packages + apps

# Individual apps:
cd apps/engine && pnpm dev     # start engine (Vite, port 5173)
cd apps/portal && pnpm dev     # start portal (Next.js, port 3000)
cd apps/portal && pnpm build   # build: next build 2>&1 | tail -30
```

There are no tests currently — the `__tests__/` directories are planned but not yet created.

## Architecture

### The Two-Process Split

The portal (`apps/portal`) is the Next.js shell. The engine (`apps/engine`) is a separate Vite/WebGPU renderer embedded as an iframe or standalone page. Communication between the two happens via `window.postMessage` using the `IpcMessage` union type from `@civ/protocol`. The portal sends `INIT_MAP` with map data and units; the engine sends back `HEX_CLICKED` events.

### Game Logic (`packages/logic`)

The engine is a **pure TypeScript, headless state machine** with no React, no browser APIs, and no `Math.random()`.

- **Entry point**: `produceNextState(state, command) => GameState` in `stateManager.ts`
- **`END_TURN`** is a meta-action handled directly by `stateManager.ts` — it runs `runSystems()` and advances the turn counter
- **All other commands** are routed through `ActionRegistry` in `core/registry.ts`. Each action has `validate()` (pure check, no mutation) and `perform()` (returns new state via spread)
- **Systems pipeline** (`core/systemRunner.ts`): `runProductionSystem → runGrowthSystem → runHealingSystem`, run at end-of-turn only. Actions must never call systems directly.
- **PRNG**: `helpers/prng.ts` — `Math.random()` is forbidden inside `packages/logic`. Thread `nextSeed` through `GameState.randomSeed`.
- **Immutability**: All state transitions use spread operators. Never mutate the previous state.

### Adding a New Action

1. Create `packages/logic/src/<category>/MyAction.ts` implementing `GameAction<MyCommand>`
2. Add the `Command` variant to `packages/logic/src/types.ts`
3. Register in `packages/logic/src/core/registry.ts`

### Adding a New System

1. Create `packages/logic/src/<category>/mySystem.ts` exporting `(state: GameState) => GameState`
2. Add to `SYSTEM_PIPELINE` in `packages/logic/src/core/systemRunner.ts`

### Zustand Store (`apps/portal/src/store/useGameStore.ts`)

The portal bridges the pure engine to React via a Zustand store that holds `GameState`, `selectedUnitId`, and exposes `dispatch(command)` → calls `produceNextState`. The store also contains the map generator (`generateHexMap`) and `createInitialState`.

Note: `apps/portal/src/store/gameStore.ts` is a second, older store for a camera/entity system (`useGameStore` from `@/game/camera/types`). The active logic-driven store is `useGameStore.ts`.

### Engine Renderer (`apps/engine`)

- Uses **Three.js WebGPU** (`three/webgpu`) with React Three Fiber
- `TileGrid.tsx` renders the hex map as an `instancedMesh` using **Three.js Shader Language (TSL)** nodes — this is not standard GLSL. Use `three/tsl` imports (`storage`, `instanceIndex`, `color`, `select`, etc.)
- Terrain heightmap is baked GPU-side via a WebGPU compute shader (`renderer/compute/HeightmapCompute.ts`)
- `@civ/math`'s `generateMapBuffer()` packs map data into a `Float32Array` (4 floats per tile: q, r, terrain type ID, visibility)
- The engine runs standalone (generates its own mock map) when `window.top === window.self`
- Debug panels are toggled via URL params: `?lightdebug`, `?terraingrid`, `?splines`

### Hex Coordinate System

All code uses **flat-top axial coordinates** (`q, r`). The `HexId` string format is `"q,r"`. Functions `hexKey()` and `parseHexKey()` convert between them. World-space projection: `x = 1.5 * q * SIZE`, `z = sqrt(3) * (r + q/2) * SIZE`. The shared math lives in both `@civ/math` (world/rendering) and `@civ/logic`'s `helpers/hexMath.ts` (game logic).

### AI / Vibe Console

`apps/portal/src/app/api/ai/route.ts` is a stub API route. `src/lib/ai/config.ts` contains the system prompt and model config (`gpt-4o-mini`). The real Vercel AI SDK integration (streaming via `streamText`) is commented out pending an `OPENAI_API_KEY` env var.

## Naming Conventions

- `camelCase.ts` for modules, `PascalCase.tsx` for React components
- `PascalCase` interfaces, `UPPER_SNAKE_CASE` constants
- No `any` except in registry internals
- Discriminated unions with `type: "SOME_ACTION"` over enums

## Next.js Version Warning

The portal uses **Next.js 16.2.4** with React 19 and the React Compiler (`reactCompiler: true`). This version has breaking API changes from older Next.js — read `node_modules/next/dist/docs/` before writing App Router code.

## Helper Library Reference (`packages/logic`)

| Helper | Functions |
|--------|-----------|
| `HexMath` | `hexKey`, `parseHexKey`, `hexS`, `hexDistance`, `hexNeighbours`, `isAdjacent`, `hexRing`, `hexArea`, `HEX_DIRECTIONS` |
| `Economy` | `canAfford`, `deductCost`, `addYield`, `sumYields`, `scaleYields` |
| `PRNG` | `nextRandom`, `randomInt`, `randomPick` |

Use these instead of reimplementing hex math or economy operations inline.
