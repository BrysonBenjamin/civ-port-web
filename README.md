# Game of Civ

A browser-based 4X strategy game built on WebGPU, React Three Fiber, and a pure TypeScript game engine.

**Author:** [BrysonBenjamin](https://github.com/BrysonBenjamin)

---

## What is this?

Game of Civ reimagines the classic 4X genre (eXplore, eXpand, eXploit, eXterminate) as a native browser experience. The renderer uses WebGPU via Three.js's TSL (Three.js Shader Language) node graph system, while the game logic runs as a headless, deterministic TypeScript state machine — no browser APIs, no `Math.random()`, fully testable.

---

## Monorepo Structure

```
apps/
  engine/   — WebGPU 3D renderer (Vite + React Three Fiber, port 5173)
  portal/   — Next.js 16 marketing/launcher shell (port 3000)
packages/
  types/    — Canonical shared types: HexId, Unit, Tile, BaseTerrainType
  math/     — Hex↔world coordinate transforms, GPU map buffer generation
  logic/    — Pure TS game engine: state, actions, systems, PRNG
  assets/   — Terrain palettes, asset manifests
  protocol/ — IPC message types for portal↔engine communication
docs/
  adr/          — Architecture Decision Records
  architecture/ — Pipeline, buffer spec, IPC protocol
  management/   — Project governance, task tracking, audit log
tasks/
  active/     — Open tasks (T-L*, T-P*, T-E*, T-X*)
  completed/  — Archived completed tasks
```

---

## Tech Stack

| Layer | Tech |
|-------|------|
| Renderer | Three.js WebGPU + React Three Fiber |
| Shaders | Three.js Shader Language (TSL) node graphs |
| Portal shell | Next.js 16 + React 19 + React Compiler |
| Game logic | Pure TypeScript state machine (no browser APIs) |
| State (React) | Zustand |
| Build system | pnpm + Turborepo |
| Testing | Vitest (logic), Playwright (portal E2E) |
| Styling | Tailwind CSS |

---

## Architecture Highlights

### Two-Process Split

The portal (`apps/portal`) is a Next.js shell that embeds the engine (`apps/engine`) in an iframe. They communicate via `window.postMessage` using a typed `IpcMessage` union from `@civ/protocol`. The portal sends `INIT_MAP` with map data; the engine sends back `HEX_CLICKED` events.

### Game Logic

The logic package is a pure, headless state machine:

- **Entry point**: `produceNextState(state, command) => GameState`
- **`END_TURN`** runs all systems (production, growth, healing) and advances the turn counter
- **All other commands** are routed through `ActionRegistry` — each action has `validate()` and `perform()`
- **PRNG**: Seeded, deterministic — `Math.random()` is forbidden inside `packages/logic`
- **Immutability**: All state transitions use spread operators

### Hex Coordinate System

Flat-top axial coordinates (`q, r`). `HexId` strings are `"q,r"`. World projection: `x = 1.5 * q * SIZE`, `z = √3 * (r + q/2) * SIZE`.

---

## Getting Started

```bash
# Install dependencies
pnpm install

# Start the portal (Next.js, port 3000)
pnpm dev

# Start portal + engine together for /play
pnpm dev:play

# Run game logic tests (45 tests)
cd packages/logic && pnpm test

# Type-check everything
pnpm typecheck

# Lint everything
pnpm lint
```

---

## Key Docs

| Document | Description |
|----------|-------------|
| `docs/adr/README.md` | Architecture Decision Records index |
| `docs/architecture/action-system-pipeline.md` | Command → GameState flow |
| `docs/architecture/buffer-specification.md` | Float32Array GPU buffer format |
| `docs/architecture/ipc-protocol.md` | Portal↔Engine postMessage protocol |
| `packages/logic/docs/logic-roadmap.md` | Planned engine features |
| `AGENTS.md` | Agent constitution for AI-assisted development |

---

## Contributing

This project uses a parallel agent workflow with git worktrees. Open tasks are tracked in `tasks/active/` with `T-L*` (logic), `T-P*` (portal), `T-E*` (engine), and `T-X*` (cross-domain) prefixes. See `docs/management/AGENTS.md` for the full task protocol.
