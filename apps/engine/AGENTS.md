# Engine Agent Context — `apps/engine`

Vite + React Three Fiber WebGPU renderer. Runs standalone on port 5173. Receives map data from the portal via postMessage; sends `HEX_CLICKED` events back.

## Dev & Build

```bash
cd apps/engine && pnpm dev     # Vite dev server, port 5173
cd apps/engine && pnpm build   # Production build
```

Debug URL params (toggle dev overlays): `?lightdebug` · `?terraingrid` · `?splines`

Standalone mode: when `window.top === window.self`, engine auto-generates a 64×64 mock map — no portal required for isolated development.

## Architecture Rules (Non-Negotiable)

| Rule | Source |
| :--- | :--- |
| All shaders use **TSL nodes** from `three/tsl` — no GLSL `ShaderMaterial` or `RawShaderMaterial` | ADR-006 |
| `HeightmapCompute.ts` is the **only WGSL file** in the project — everything else uses TSL | ADR-006 |
| Hex world projection: `x = 1.5 * q * SIZE`, `z = √3 * (r + q/2) * SIZE` (flat-top axial) | ADR-007 |
| Buffer stride is **4 floats/tile** `[q, r, terrainType, visibility]` — do not change without T-E007 coordinated PR | ADR-005 |
| Keep the engine display-only at the behavior level — no command resolution, validation, or state mutation. Pure shared helper imports must stay logic-free. | ADR-003 |

## Key Files

| File | Role |
| :--- | :--- |
| `src/TileGrid.tsx` | Hex map `instancedMesh`, TSL vertex/fragment shaders — main render component |
| `src/renderer/compute/HeightmapCompute.ts` | WGSL compute shader that bakes GPU-side heightmap |
| `src/entities/UnitManager.tsx` | Unit mesh instancing and positioning |
| `src/constants.ts` | `SIZE` constant and world-projection values |
| `src/App.tsx` | Root: postMessage listener, scene bootstrap |
| `src/systems/InputManager.tsx` | Ray-cast hex picking → `HEX_CLICKED` IPC dispatch |

## IPC Boundary

Engine is a **display-only consumer**. It receives map state and sends user input events:

- Receives: `INIT_MAP` (Float32Array tile buffer + unit list) from portal
- Sends: `HEX_CLICKED { hexId }` to portal

Do not put game logic, command resolution, or state mutation in the engine. Pure geometry and hex-helper imports do not change that boundary. Full IPC spec: @docs/architecture/ipc-protocol.md

## Buffer Format

`@civ/math`'s `generateMapBuffer()` packs tiles as `Float32Array` with **4 floats per tile**:

```
[q, r, terrainType, visibility]
```

Terrain IDs: 1=plains · 2=grassland · 3=tundra · 4=desert · 5=ocean · 6=snow

Full spec: @docs/architecture/buffer-specification.md

## New Ideas

Append discoveries and improvement ideas to `backlog/engine.md` — see `docs/management/AGENTS.md` for the backlog item format. Pending items can later be promoted into `tasks/active/` during triage.

## TSL Patterns

Use these imports for shader nodes — not GLSL:

```typescript
import { storage, instanceIndex, color, select, equal, float, smoothstep } from 'three/tsl';
```

Tile positions are computed GPU-side from `q, r` in `StorageInstancedBufferAttribute` via the `storage()` node. Biome colour selection uses `select(equal(typeIdNode, float(N)), …)` chains.
