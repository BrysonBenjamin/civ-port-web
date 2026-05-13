# IPC Protocol — Portal ↔ Engine

The portal (Next.js) and engine (Vite/WebGPU) are separate processes
communicating via `window.postMessage`. This document defines the message
contract.

**Source of truth:** `packages/protocol/src/index.ts`

## Message Types

```typescript
export type IpcMessage =
  | HexClickedEvent    // Engine → Portal
  | HexHoveredEvent    // Engine → Portal
  | HexUnhoveredEvent  // Engine → Portal
  | InitMapEvent       // Portal → Engine
  | WorldgenPreviewEvent // Portal → Engine
  | InputClickEvent    // Portal → Engine
  | UnitMoveEvent      // Portal → Engine
  | FocusUnitEvent;    // Portal → Engine
```

---

## Portal → Engine

### `INIT_MAP`

Initialises the renderer with the current map state and unit list.
Sent once on game start, and again after `resetGame()`.

```typescript
type InitMapEvent = {
  type: "INIT_MAP";
  width: number;          // map width in hex columns
  height: number;         // map height in hex rows
  mapData: Record<string, EngineTileSnapshot>;   // keyed by HexId "q,r"
  units: Unit[];
  worldgen?: {
    mapType: "pangaea" | "continents";
    seed: number;
    riverDensity: number;
  };
};
```

**Engine handler:** `ProductionRoot.tsx` / `SandboxRoot.tsx` — derive the GPU
buffer locally via `generateMapBuffer(width, height, mapData)`. The production
environment stays in a loading state until an `INIT_MAP` payload passes this
validation path; malformed payloads are ignored with a small console warning.

---

### `WORLDGEN_PREVIEW`

Refreshes the renderer with a deterministic worldgen preview without implying
that the message is a full bootstrap. The payload mirrors `INIT_MAP`, but the
engine can distinguish preview refreshes from first-load setup and log them
separately.

```typescript
type WorldgenPreviewEvent = {
  type: "WORLDGEN_PREVIEW";
  previewKind: "worldgen" | "stage";
  overlayLayerId?: "terrain" | "elevation" | "moisture" | "temperature" | "tectonic" | "hydrology" | "ownership";
  stage?: "landmass" | "climate" | "hydrology" | "assembly";
  // ...same scene payload fields as INIT_MAP
};
```

**Engine handler:** `ProductionRoot.tsx` / `SandboxRoot.tsx` — validate the
scene payload, rebuild the local scene data, and keep the render path identical
to `INIT_MAP` while preserving preview-specific intent in logs and debugging
tools.

---

### `INPUT_CLICK`

Forwards a raw mouse click from the portal's overlay layer into the engine.
Used when the portal wants to drive the 3D scene's picking logic.

```typescript
type InputClickEvent = {
  type: "INPUT_CLICK";
  clientX: number;
  clientY: number;
};
```

---

### `UNIT_MOVE`

Commands a specific unit to move to a target hex. The engine animates the
move; the portal's Zustand store is updated via `dispatch({ type: "MOVE_UNIT" })`.

```typescript
type UnitMoveEvent = {
  type: "UNIT_MOVE";
  unitId: string;
  targetHexId: string;   // format: "q,r"
};
```

---

### `FOCUS_UNIT`

Requests a smooth camera pan to a specific unit and syncs the engine-side
selection highlight to that same unit.

```typescript
type FocusUnitEvent = {
  type: "FOCUS_UNIT";
  unitId: string;
};
```

The engine resolves the unit's current world position from the latest
`INIT_MAP` / `UNIT_MOVE` snapshot, eases the camera toward that point over
roughly 300ms, and keeps normal pan clamping active throughout the animation.

---

## Engine → Portal

### `HEX_CLICKED`

Emitted when the engine's ray-cast intersects the hex grid. The portal uses
the 3D intersection point to determine which `HexId` was clicked.

```typescript
type HexClickedEvent = {
  type: "HEX_CLICKED";
  coord: { q: number; r: number };
  intersectPoint: { x: number; y: number; z: number };
};
```

The engine now emits both the resolved axial coordinate and the world-space hit
point so the portal can use either representation without re-deriving the hex.

### `HEX_HOVERED`

Optional hover signal emitted while the pointer moves over the hex grid.

```typescript
type HexHoveredEvent = {
  type: "HEX_HOVERED";
  coord: { q: number; r: number };
};
```

### `HEX_UNHOVERED`

Optional hover-clear signal emitted when the pointer leaves the grid.

```typescript
type HexUnhoveredEvent = {
  type: "HEX_UNHOVERED";
};
```

---

## Message Flow Diagram

```
┌─────────────────────────┐      postMessage      ┌──────────────────────────┐
│    Portal (port 3000)   │ ──── INIT_MAP ──────► │   Engine (port 5173)     │
│    apps/portal          │ ─ WORLDGEN_PREVIEW ─► │   apps/engine            │
│    apps/portal          │ ──── INPUT_CLICK ───► │   apps/engine            │
│                         │ ──── UNIT_MOVE ─────► │                          │
│                         │ ──── FOCUS_UNIT ────► │                          │
│                         │ ◄─── HEX_CLICKED ──── │                          │
└─────────────────────────┘                        └──────────────────────────┘
```

---

## Standalone Mode

The engine now routes between three top-level environments:

- Missing or unknown `?env=` values fall back to `sandbox`
- `?env=sandbox` self-bootstraps a 64×64 mock map for isolated development
- `?env=studio` boots a deterministic 3×3 fixture for material debugging
- `?env=production` waits for a validated `INIT_MAP` before mounting the live scene

```typescript
resolveEngineEnvironment(window.location.search);
```

This keeps direct launches usable at `http://localhost:5173` while separating
Sandbox and Studio work from the production path.

---

## Proposed: `sequenceId` (not yet implemented)

See [ADR-003](../adr/ADR-003-portal-engine-two-process.md) for rationale.

For async request/response correlation, a `sequenceId: number` field can be
added to each message. The sender increments a counter; the receiver echoes
the `sequenceId` in its response. This allows the portal to `await` a specific
engine acknowledgement:

```typescript
// Proposed extension
type InitMapEvent = {
  type: "INIT_MAP";
  sequenceId: number;   // ← new field
  // ...existing fields
};
```

**When to implement:** when the portal needs to block on engine confirmation
before proceeding (e.g., wait for heightmap bake to complete before enabling
unit selection).
