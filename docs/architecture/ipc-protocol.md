# IPC Protocol — Portal ↔ Engine

The portal (Next.js) and engine (Vite/WebGPU) are separate processes
communicating via `window.postMessage`. This document defines the message
contract.

**Source of truth:** `packages/protocol/src/index.ts`

## Message Types

```typescript
export type IpcMessage =
  | HexClickedEvent    // Engine → Portal
  | InitMapEvent       // Portal → Engine
  | InputClickEvent    // Portal → Engine
  | UnitMoveEvent;     // Portal → Engine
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
  mapData: Record<string, Tile>;   // keyed by HexId "q,r"
  units: Unit[];
};
```

**Engine handler:** `App.tsx` — calls `generateMapBuffer(width, height, mapData)`
and triggers the heightmap compute bake.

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

## Engine → Portal

### `HEX_CLICKED`

Emitted when the engine's ray-cast intersects the hex grid. The portal uses
the 3D intersection point to determine which `HexId` was clicked.

```typescript
type HexClickedEvent = {
  type: "HEX_CLICKED";
  intersectPoint: { x: number; y: number; z: number };
};
```

The portal converts the world-space point to a `HexId` using
`worldToAxial(x, z, HexConstants.SIZE)` from `@civ/math`.

---

## Message Flow Diagram

```
┌─────────────────────────┐      postMessage      ┌──────────────────────────┐
│    Portal (port 3000)   │ ──── INIT_MAP ──────► │   Engine (port 5173)     │
│    apps/portal          │ ──── INPUT_CLICK ───► │   apps/engine            │
│                         │ ──── UNIT_MOVE ─────► │                          │
│                         │ ◄─── HEX_CLICKED ──── │                          │
└─────────────────────────┘                        └──────────────────────────┘
```

---

## Standalone Mode

When the engine detects `window.top === window.self` (i.e., it is not embedded
in an iframe), it self-bootstraps by posting a synthetic `INIT_MAP` to itself
with a 64×64 procedurally generated mock map:

```typescript
if (window.top === window.self) {
  window.postMessage({ type: 'INIT_MAP', width: 64, height: 64, mapData, units: [] }, '*');
}
```

This allows the engine to be developed and tested independently at
`http://localhost:5173`.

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
