# Game of Civ — Root Agent Context

> For domain-specific context, see the AGENTS.md file in the relevant app or package.
> This file covers the full monorepo: structure, commands, architecture overview, naming conventions.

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
docs/
  adr/          — Architecture Decision Records (10 ADRs, see docs/adr/README.md)
  architecture/ — Pipeline, buffer spec, and IPC protocol docs
  management/   — Project governance: AGENTS.md (agent constitution), MANIFEST.md, TASKS.md, AUDIT_LOG.md
tasks/
  active/       — Source of truth for all open tasks (T-L*, T-P*, T-E*, T-X* per domain)
  completed/    — Archive of completed tasks, including historical C-* bootstrap records
backlog/
  logic.md, portal.md, engine.md  — Pre-triage queue, append-only by agents
  archive/                         — Archived promoted items, read-only audit trail
```

## Commands

```bash
# From repo root (runs portal via Turbo):
pnpm dev            # start @civ/portal only (Next.js)
pnpm dev:play       # start portal + engine together for /play
pnpm dev:portal     # explicit portal-only dev
pnpm dev:engine     # explicit engine-only dev
pnpm build          # build all packages + apps
pnpm lint           # lint all packages + apps
pnpm typecheck      # type-check all packages + apps

# Individual apps:
cd apps/engine && pnpm dev     # start engine (Vite, port 5173)
cd apps/portal && pnpm dev     # start portal (Next.js, port 3000)
cd apps/portal && pnpm build   # build: next build 2>&1 | tail -30
```

Automated coverage currently lives in `packages/logic/tests/`: 10 Vitest modules / 45 tests via `cd packages/logic && pnpm test`. App-level coverage is still sparse.

## Architecture

### The Two-Process Split

The portal (`apps/portal`) is the Next.js shell. The engine (`apps/engine`) is a separate Vite/WebGPU renderer embedded as an iframe or standalone page. Communication between the two happens via `window.postMessage` using the `IpcMessage` union type from `@civ/protocol`. The portal sends `INIT_MAP` with map data and units; the engine sends back `HEX_CLICKED` events.

Full IPC spec: `docs/architecture/ipc-protocol.md`

### Game Logic (`packages/logic`)

The engine is a **pure TypeScript, headless state machine** with no React, no browser APIs, and no `Math.random()`.

- **Entry point**: `produceNextState(state, command) => GameState` in `state/store.ts`
- **`END_TURN`** is a meta-action handled directly by `state/store.ts` — it runs `runSystems()` and advances the turn counter
- **All other commands** are routed through `ActionRegistry` in `actions/registry.ts`. Each action has `validate()` (pure check, no mutation) and `perform()` (returns new state via spread)
- **Systems pipeline** (`systems/pipeline.ts`): `runProductionSystem → runBorderExpansionSystem → runGrowthSystem → runHealingSystem → runVisibilitySystem → runProgressionSystem → runResourceSystem → runLoyaltySystem → runGrievanceDecaySystem`, run at end-of-turn only. Actions must never call systems directly.
- **PRNG**: `utils/prng.ts` — `Math.random()` is forbidden inside `packages/logic`. Thread `nextSeed` through `GameState.randomSeed`.
- **Immutability**: All state transitions use spread operators. Never mutate the previous state.

Full pipeline doc: `docs/architecture/action-system-pipeline.md`

#### `packages/logic` File Layout

```
packages/logic/src/
├── index.ts              ← public barrel (single import surface for consumers)
├── types.ts              ← all 6 GDS layers: World/Entity/Player/Meta/Command/Action
├── actions/
│   ├── registry.ts       ← ActionRegistry: command string → GameAction handler
│   └── handlers/         ← one file per player-controlled mechanic
│       ├── move.ts, attack.ts, foundCity.ts, buildImprovement.ts
│       ├── addTag.ts, setGlobalModifier.ts
├── systems/
│   ├── pipeline.ts       ← SYSTEM_PIPELINE runner (add new systems here)
│   ├── healingSystem.ts, visibilitySystem.ts
│   ├── economy/
│   │   ├── productionSystem.ts, growthSystem.ts, borderExpansionSystem.ts
│   ├── progression/, resources/, loyalty/, diplomacy/
├── state/
│   ├── store.ts          ← produceNextState (rigid — do not add inline logic)
│   ├── gameLoop.ts       ← tick() API surface
│   └── bootstrap.ts      ← createInitialState / generateHexMap (migrated from portal)
├── modifiers/index.ts    ← scaffold: Civ6-style Effect/Requirement engine
├── constants/index.ts    ← game balance values (move costs, XP, thresholds)
└── utils/
    ├── hexMath.ts, prng.ts, economyMath.ts, cityYields.ts
```

#### Adding a New Action

1. Add the `Command` variant to `packages/logic/src/types.ts`
2. Create `packages/logic/src/actions/handlers/MyAction.ts` implementing `GameAction<MyCommand>`
3. Register in `packages/logic/src/actions/registry.ts`

#### Adding a New System

1. Create `packages/logic/src/systems/mySystem.ts` exporting `(state: GameState) => GameState`
2. Add to `SYSTEM_PIPELINE` in `packages/logic/src/systems/pipeline.ts`

### Zustand Store (`apps/portal/src/store/useGameStore.ts`)

The portal bridges the pure engine to React via a Zustand store that holds `GameState`, `selectedUnitId`, and exposes `dispatch(command)` → calls `produceNextState`. The store also contains the map generator (`generateHexMap`) and `createInitialState`.

Note: `apps/portal/src/store/gameStore.ts` is a second, older store for a camera/entity system. The active logic-driven store is `useGameStore.ts`. Never put game logic in the camera store.

### Engine Renderer (`apps/engine`)

- Uses **Three.js WebGPU** (`three/webgpu`) with React Three Fiber
- `TileGrid.tsx` renders the hex map as an `instancedMesh` using **Three.js Shader Language (TSL)** nodes — this is not standard GLSL. Use `three/tsl` imports (`storage`, `instanceIndex`, `color`, `select`, etc.)
- Terrain materials currently stay entirely in TSL node graphs; this checkout does not ship a standalone WGSL compute pass
- `@civ/math`'s `generateMapBuffer()` packs map data into a `Float32Array` (8 floats per tile: q, r, terrain type ID, elevation, feature type ID, visibility, edge mask, resource ID)
- The engine runs standalone (generates its own mock map) when `window.top === window.self`
- Debug panels are toggled via URL params: `?lightdebug`, `?terraingrid`, `?splines`

Full buffer spec: `docs/architecture/buffer-specification.md`

### Hex Coordinate System

All code uses **flat-top axial coordinates** (`q, r`). The `HexId` string format is `"q,r"`. Functions `hexKey()` and `parseHexKey()` convert between them. World-space projection: `x = 1.5 * q * SIZE`, `z = sqrt(3) * (r + q/2) * SIZE`. The shared math lives in both `@civ/math` (world/rendering) and `@civ/logic`'s `utils/hexMath.ts` (game logic).

### AI / Vibe Console

`apps/portal/src/app/api/ai/route.ts` is a stub API route. `src/lib/ai/config.ts` contains the system prompt and model config (`gpt-4o-mini`). The real Vercel AI SDK integration (streaming via `streamText`) is commented out pending an `OPENAI_API_KEY` env var.

## Documentation

| Document | Description |
|----------|-------------|
| `docs/adr/README.md` | ADR index (10 architecture decision records) |
| `docs/architecture/action-system-pipeline.md` | Full Command → GameState flow diagram |
| `docs/architecture/buffer-specification.md` | Float32Array GPU buffer format |
| `docs/architecture/ipc-protocol.md` | Portal↔Engine postMessage protocol |
| `packages/logic/docs/logic-roadmap.md` | Planned migrations and future actions/systems |
| `packages/logic/tests/README.md` | Test strategy and planned coverage |
| `docs/management/MANIFEST.md` | Live project state: architecture summary, scaling milestones, tech debt log |
| `docs/management/TASKS.md` | Checked-in task summary — source of truth is `tasks/active/*.md` |
| `docs/management/AUDIT_LOG.md` | Reasoning traces for non-obvious decisions |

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
| `computeCityYields` | `computeCityYields(state, city) → CityYields` — canonical per-city yield calc (tile yields + buildings + pop science bonus) |

Use these instead of reimplementing hex math, economy operations, or city yield logic inline.

## Branch Strategy

Three-tier hierarchy — **never skip a level**:

```
main          ← production; deployed to Cloudflare (Workers + Pages)
  └── develop ← integration / staging; Cloudflare Preview
        └── feature branches (claude/*, T-P*, T-E*, etc.)
```

| Branch | Purpose | Who merges here |
|--------|---------|-----------------|
| `main` | Production. Each merge triggers a Cloudflare deploy. | PRs from `develop` only |
| `develop` | Shared integration. Accumulates finished features before promotion. | PRs from feature branches |
| `feature/*` | One task, one branch. Short-lived. | Individual agents / contributors |

**Rules:**
- All feature branches **must base from `develop`**: `git fetch origin develop && git checkout -b my-branch origin/develop`
- PRs **target `develop`**, not `main`
- `develop` → `main` is a deliberate promotion step (weekly or after an epic lands), not automatic
- Hotfixes: branch from `main`, merge back to **both** `main` and `develop`

## Parallel Agent Workflows

When running multiple agents simultaneously on this repo, use git worktrees to prevent file-locking collisions:

```bash
# Always base worktrees from develop, not main
git fetch origin develop
git worktree add .worktrees/<branch-name> -b <branch-name> origin/develop
```

Each agent works in its own worktree. Per-domain context files scope agent context automatically:

| Domain | Agent Context File |
|--------|--------------------|
| Engine (`apps/engine`) | `apps/engine/AGENTS.md` |
| Logic (`packages/logic`) | `packages/logic/AGENTS.md` |
| Portal (`apps/portal`) | `apps/portal/AGENTS.md` (`apps/portal/CLAUDE.md` delegates here) |
| Governance | `docs/management/AGENTS.md` |

## Task Protocol (Parallel Worktrees)

Open work uses `T-L*`, `T-P*`, `T-E*`, and `T-X*` IDs. Some completed bootstrap records use `C-*`; treat those as historical completed entries and do not reuse the prefix for new active work.

When starting a task in a worktree:
1. Create your feature branch from `develop` (see Parallel Agent Workflows above)
2. Set `claimed_by: <your-worktree-branch-name>` in the task file under `tasks/active/`
3. Set `status: in-progress`
4. Only modify task files in your domain (`T-L*` for logic, `T-E*` for engine, `T-P*` for portal, or `T-X*` when the work is explicitly cross-domain)
5. On completion: move the file from `tasks/active/` to `tasks/completed/`, set `status: done`, add `completed_date`
6. Open a PR targeting `develop`

`docs/management/TASKS.md` is a checked-in summary of task frontmatter. If it drifts, trust `tasks/active/*.md` and `tasks/completed/*.md`.
