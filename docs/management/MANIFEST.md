# Project Manifest

## Current Architecture State

**Game of Civ** is a browser-based 4X strategy game built as a pnpm + Turborepo monorepo. The system is split across three concerns: a pure TypeScript headless state machine (`packages/logic`) with deterministic, immutable, command-driven game logic; a Next.js 16.2.4 portal (`apps/portal`) that serves as the launcher shell and bridges game state to React via Zustand; and a separate Vite + Three.js WebGPU renderer (`apps/engine`) that communicates with the portal exclusively via `window.postMessage` IPC. The engine runs standalone when not embedded (self-bootstraps with a 64×64 mock map). Hex geometry is flat-top axial `(q, r)` throughout; GPU tile data is packed as a `Float32Array` (8 floats per tile) and rendered via TSL (Three Shading Language) node graphs.

**Functional layout** (`packages/logic/src/`): `actions/handlers/`, `systems/`, `state/`, `utils/`, `constants/`, `modifiers/` — migrated 2026-04-27.

**Wave 1 content foundation**: `packages/rules` now owns the versioned,
JSON-safe rules-pack schema and deterministic fail-closed compiler;
`packages/content` owns file-backed content packs. The current official
`minimal-core` pack now drives pack-backed session identity, the standard start
profile, and starting-unit runtime templates. Version-2 saves persist canonical
worldgen input, exact bounded map dimensions, and a full command log, then
restore only when replay reproduces the expected state hash. Valid version-1
square saves migrate by inferring their original dimensions. Existing
`packages/logic` registries and the general rules DSL remain
runtime-authoritative/inert until their later vertical migrations.

**Wave 2 authoritative play world**: the portal now generates one retained
world snapshot and bootstraps `GameState` from that exact snapshot. Live
`/play` scene payloads project the current `GameState.map`, actual snapshot
dimensions, gameplay entities, selection, and active-player visibility through
`INIT_MAP`; `WORLDGEN_PREVIEW` is reserved for explicit developer stage
inspection. Structural map changes invalidate the full scene while unit
occupancy and visibility remain on their bounded delta lanes. Live HUD binding,
production choices, and technology/civic targeting now subscribe to the same
authoritative store. Every live command now enters an uncapped pack-bound
session log, and the HUD exposes a local browser slot that reloads the exact
rectangular world by verified deterministic replay. Canvas hex picks now
resolve in the logic bridge with stable layered
unit selection, friendly-stack cycling, active-unit targeting, enemy
inspection, and isolated developer-preview inspection. The production route
now mounts a compact live command HUD, selected-unit action toolbar, live city
details, and a `GameState.map` minimap; the former decorative HUD is no longer
part of `/play`. The technology and civic routes render the logic-owned DAGs,
live prerequisites, progress, yields, and typed `SET_RESEARCH` commands. Owned
city details expose the catalog-backed unit/building queue through typed
`QUEUE_PRODUCTION` commands, including validator-backed duplicate rejection.
Catalog `UNIT_*` identifiers now resolve to canonical runtime templates for the
entire queueable unit catalog. Completed units remain queued when their local
spawn layer is blocked, and combat atomically maintains entity, tile, and layer
occupancy while consuming the attacker action and advancing legal melee wins.
Player-scoped tag, policy, and district commands are pinned to the active turn.

**Wave 3 early-city foundation**: the primary economy contract now carries
independent Food, Production, Gold, Science, Culture, and Faith from rules-pack
content through protocol, authoritative state, engine projections, portal UI,
save validation, and deterministic hashing. Cities work their center plus
explicit citizen assignments instead of every owned plot. The compiled
`minimal-core` pack supplies the first live improvement and building rules:
Farm adds derived Food without mutating terrain, while Granary costs 65
Production and grants +1 Food plus +2 Housing. Growth consumes 2 Food per
citizen, applies the Housing speed bands and hard cap, preserves overflow, and
advances only for the active player. The live city panel exposes all six yields,
effective plot output, atomic citizen assignment, and the fail-closed pack
building catalog. Direct renderer clicks now resolve against the gameplay plane
and reach the portal selection bridge even though tile placement is GPU-driven.

---

## Scaling Milestones

- [ ] **Alpha:** Core 7-command action set verified with full test coverage; engine renders all 6 terrain types correctly.
- [ ] **Beta:** Performance benchmarks met on 64×64 maps; modifiers engine implemented.
- [ ] **Production:** Security audit complete; env vars enforced via runtime checks; hardcoded localhost URLs removed; AI route live.

---

## Technical Debt & Prototyping Shortcuts

| Entry Date | ID | Domain | Component | Description | Refactor Priority |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 2026-04-27 | D-001 | Logic | `packages/logic/src/state/initial.ts` | `createInitialState()` and `generateHexMap()` still live in `apps/portal/src/store/useGameStore.ts`. Stub placeholder only. | ~~High~~ Resolved by T-L004 |
| 2026-04-27 | D-002 | Logic | `packages/logic/src/modifiers/index.ts` | Civ6-style Effect/Requirement engine is scaffold only — `export {}`. Modifiers are not data-driven yet. | ~~Medium~~ Resolved by T-L010 |
| 2026-04-27 | D-003 | Portal | `apps/portal/src/app/api/ai/route.ts` | AI Vibe Console route stubs hardcoded response. Vercel AI SDK streaming commented out pending `OPENAI_API_KEY`. | Medium |
| 2026-04-27 | D-004 | Portal | `apps/portal/src/app/page.tsx:31` | Engine iframe URL hardcoded to `http://localhost:5173`. Breaks in any non-localhost deployment. | ~~High~~ Resolved by T-P002 |
| 2026-04-27 | D-005 | Portal | `apps/portal/src/store/useGameStore.ts` | `BASE_YIELDS` and `FEATURE_YIELD_BONUS` tables belong in `packages/logic/constants/index.ts` but remain portal-side. | ~~Medium~~ Resolved by T-L004 |
| 2026-04-27 | D-006 | Logic | `systems/healingSystem.ts` | Defines `const HEAL_PER_TURN = 5` locally — duplicates the constant already in `constants/index.ts`. | ~~Low~~ Resolved by T-L005 |
| 2026-04-27 | D-007 | Logic | `systems/economy/growthSystem.ts` | Inline magic numbers for growth threshold — should import from `constants/index.ts`. | ~~Low~~ Resolved by T-L005 |
| 2026-04-27 | D-008 | Cross | Entire monorepo | Zero test files. 10 test modules planned in `packages/logic/tests/README.md`, none implemented. No test runner configured. | ~~Critical~~ Resolved by T-L001 |
| 2026-04-27 | D-009 | Cross | Root / `apps/portal` | No `.env.example` file. `OPENAI_API_KEY` and `NEXT_PUBLIC_ENGINE_URL` are undocumented. | ~~High~~ Resolved by T-X003 |
| 2026-05-11 | D-010 | Engine + Cross | `apps/engine/src/TileGrid.tsx`, `apps/portal/src/app/play/page.tsx` | Holographic overlay system: (1) `computeLayerOverlayColors` runs synchronously on the React render thread — should be `useMemo` or Web Worker for large maps; (2) every `overlayAttr` change recompiles the TSL material — mutate buffer in-place with `needsUpdate = true` instead; (3) `overlayColors` is structured-cloned through iframe postMessage on every INIT_MAP — a dedicated `UPDATE_OVERLAY` IPC type would decouple overlay updates from full map resends. | Normal |

---

## Planned Features Not Yet Implemented

### Commands (types defined, no handlers)

| Command | Description | Domain | Linked ADR / Roadmap |
| :--- | :--- | :--- | :--- |
| `PROPOSE_DEAL` | Diplomacy deal offers | Logic | logic-roadmap.md |
| `OPEN_TRADE_ROUTE` | Trade route establishment | Logic | logic-roadmap.md |

### Systems (pipeline stubs not yet created)

| System | Description | Domain | Linked ADR / Roadmap |
| :--- | :--- | :--- | :--- |
| `combatSystem.ts` | Auto-resolve pending combat results | Logic | logic-roadmap.md |
| `tagResolverSystem.ts` | Pre-process unit vibe-string tags each turn | Logic | logic-roadmap.md |

### Buffer Format Expansion

The GPU tile buffer now ships as 8 floats/tile `[q, r, terrainType, elevation, featureType, visibility, edgeMask, resourceId]` via ADR-005 plus the ongoing **T-E035** expansion. The renderer uses the head `vec4` chunk for placement + elevation and the tail `vec4` chunk for fog-of-war visibility, edge ownership, and resource metadata without opening a second map-data channel.

---

## Planning Docs

- `docs/management/VISUAL_IPC_LOGIC_STRATEGY.md` — cross-domain strategy for
  parallel engine visuals, protocol hardening, and logic stabilization
