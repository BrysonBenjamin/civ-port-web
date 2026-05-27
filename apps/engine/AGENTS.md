# Engine Agent Context — `apps/engine`

Vite + React Three Fiber WebGPU renderer. Direct launches default to the
Sandbox environment on port 5173. Receives map data from the portal via
postMessage; sends normalized pointer events back.

## Dev & Build

```bash
cd apps/engine && pnpm dev     # Vite dev server, port 5173
cd apps/engine && pnpm build   # Production build
```

Debug URL params (toggle dev overlays): `?lightdebug` · `?terraingrid` · `?splines`

Environment routing:

- Missing or unknown `?env=` values fall back to `sandbox`
- `?env=sandbox` boots the standalone sandbox scene
- `?env=studio` boots the 3x3 Studio fixture
- `?env=production` waits for portal IPC

## Architecture Rules (Non-Negotiable)

| Rule | Source |
| :--- | :--- |
| All shaders use **TSL nodes** from `three/tsl` — no GLSL `ShaderMaterial` or `RawShaderMaterial` | ADR-006 |
| Terrain materials stay in TSL node graphs; this checkout does not ship a standalone WGSL compute pass | ADR-006 |
| Hex world projection: `x = 1.5 * q * SIZE`, `z = √3 * (r + q/2) * SIZE` (flat-top axial) | ADR-007 |
| Buffer stride is **8 floats/tile** `[q, r, terrainType, elevation, featureType, visibility, edgeMask, resourceId]` | ADR-005 |
| Keep the engine display-only at the behavior level — no command resolution, validation, or state mutation. Pure shared helper imports must stay logic-free. | ADR-003 |

## Key Files

| File | Role |
| :--- | :--- |
| `src/main.tsx` | Environment router: `production` / `sandbox` / `studio` |
| `src/environments/ProductionRoot.tsx` | Portal-driven root: listens for `INIT_MAP` |
| `src/environments/SandboxRoot.tsx` | Default direct-launch scene with mock map data |
| `src/environments/StudioRoot.tsx` | Minimal 3x3 fixture for material iteration |
| `src/environments/shared/EngineViewport.tsx` | Shared Canvas / lighting / debug shell |
| `src/TileGrid.tsx` | Hex map `instancedMesh`, TSL vertex/fragment shaders — main render component |
| `src/entities/UnitManager.tsx` | Unit mesh instancing and positioning |
| `src/constants.ts` | `SIZE` constant and world-projection values |
| `src/App.tsx` | Compatibility wrapper for the production root |
| `src/systems/InputManager.tsx` | Ray-cast hex picking → `HEX_CLICKED` IPC dispatch |

## IPC Boundary

Engine is a **display-only consumer**. It receives map state and sends user input events:

- Receives: `INIT_MAP { width, height, mapData, units }` from portal, then derives the GPU buffer locally via `generateMapBuffer()`
- Receives: `INPUT_CLICK` and `UNIT_MOVE` through the shared protocol
- Sends: `HEX_CLICKED { coord, intersectPoint }`
- Sends: `HEX_HOVERED { coord }` / `HEX_UNHOVERED`

Do not put game logic, command resolution, or state mutation in the engine. Pure geometry and hex-helper imports do not change that boundary. Full IPC spec: @docs/architecture/ipc-protocol.md

## Buffer Format

`@civ/math`'s `generateMapBuffer()` packs tiles as `Float32Array` with **8 floats per tile**:

```
[q, r, terrainType, elevation, featureType, visibility, edgeMask, resourceId]
```

Terrain IDs: 1=plains · 2=grassland · 3=tundra · 4=desert · 5=ocean · 6=snow
Feature IDs: 0=none · 1=woods · 2=hills · 3=rainforest · 4=marsh · 5=mountains · 6=reef · 7=geothermal_fissure

Full spec: @docs/architecture/buffer-specification.md

## New Ideas

Append discoveries and improvement ideas to `backlog/engine.md` — see `docs/management/AGENTS.md` for the backlog item format. Pending items can later be promoted into `tasks/active/` during triage.

## TSL Patterns

Use these imports for shader nodes — not GLSL:

```typescript
import { storage, instanceIndex, color, select, equal, float, smoothstep } from 'three/tsl';
```

Tile positions are computed GPU-side from `q, r` in `StorageInstancedBufferAttribute` via the `storage()` node. The renderer reads the head `vec4` chunk (`q`, `r`, `terrainType`, `elevation`) per tile and the tail `vec4` chunk (`featureType`, `visibility`, `edgeMask`, `resourceId`) for terrain-state shading and future river / resource passes.

Hex-edge overlays for rivers and cliffs are canonical **top-face strip meshes**
derived from `@civ/math` visible-side helpers. Do not reintroduce centered bar
primitives or alternate side-mapping geometry. See
`docs/architecture/hex-edge-overlay.md`.

## Entity GLB Asset Pipeline

3-D entity meshes (units, buildings, features, improvements, resources,
wonders) live under `public/assets/models/<category>/` and are declared in
`packages/assets/src/index.ts` (`AssetManifest.models`). The engine resolves
paths via `resolveAssetPath(category, typeId)` and loads them through the
`useEntityModel(category, typeId)` hook in `src/assets/useEntityModel.ts`.

The hook is non-suspending and gracefully falls back to `null` when:

- there is no manifest entry for the `typeId`, or
- the GLB fails to fetch (404 / parse error — logged once).

Consumers that want a GLB swap (e.g. `UnitManager`) read `{ scene }` and pass
the procedural geometry as a fallback. The low-poly facets render profile
keeps procedural geometry on purpose.

Adding a new mesh is a two-step drop-in: place the `.glb` in the matching
folder and add one line to `AssetManifest`. Full conventions (scale, pivot,
drop-in checklist) live in `apps/engine/public/assets/models/README.md`.
