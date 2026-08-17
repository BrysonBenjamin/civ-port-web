# IPC Protocol — Portal ↔ Engine

The portal (Next.js) and engine (Vite/WebGPU) are separate processes that
communicate through `window.postMessage`.

**Canonical source:** `packages/protocol/src/index.ts`

This document explains the source contract. It does not redefine it. When the
source union changes, its exhaustive `IPC_MESSAGE_LANE_BY_TYPE` map and this
inventory must change in the same task.

## Contract lanes

Every active message belongs to exactly one stable transport lane:

| Lane | Purpose | Ordering and fallback |
| :--- | :--- | :--- |
| `bootstrap` | Install or replace a complete renderable scene. | Authoritative for scene replacement. A valid bootstrap must precede scene-dependent deltas. |
| `visual-delta` | Apply a bounded presentation change without replacing the full scene. | May be ignored until a bootstrap exists. Full bootstrap remains the fallback. Coalescing is message-specific; focus requests are imperative and must not be merged as state snapshots. |
| `input-relay` | Carry pointer, keyboard, or wheel intent across the iframe boundary and report resolved picking back. | Does not mutate authoritative game state inside the engine. |
| `telemetry` | Report versioned readiness, performance, or opt-in renderer diagnostics. | Operational only; never changes gameplay state. Readiness starts a new runtime epoch and clears prior performance phases. |

The source enforces classification at compile time:

```typescript
export type IpcMessageLane =
  | "bootstrap"
  | "visual-delta"
  | "input-relay"
  | "telemetry";

export const IPC_MESSAGE_LANE_BY_TYPE = {
  // one entry for every IpcMessage["type"]
} satisfies Record<IpcMessage["type"], IpcMessageLane>;

export const IPC_MESSAGE_DIRECTION_BY_TYPE = {
  // one direction for every IpcMessage["type"]
} satisfies Record<IpcMessage["type"], IpcMessageDirection>;
```

Adding a message to `IpcMessage` without classifying its lane and direction is
therefore a TypeScript error. Runtime direction checks consume the same source
map instead of maintaining another message-name list.

## Active message inventory

| Direction | Message | Lane | Contract role |
| :--- | :--- | :--- | :--- |
| Portal → Engine | `INIT_MAP` | `bootstrap` | Install the authoritative gameplay scene projection. |
| Portal → Engine | `WORLDGEN_PREVIEW` | `bootstrap` | Replace the scene with a deterministic preview or stage snapshot. |
| Portal → Engine | `UPDATE_OVERLAY` | `visual-delta` | Replace or clear the per-tile overlay buffer. |
| Portal → Engine | `UPDATE_UNITS` | `visual-delta` | Atomically replace the bounded renderer unit projection. |
| Portal → Engine | `UPDATE_SELECTION` | `visual-delta` | Replace portal-owned unit and hex selection without moving the camera. |
| Portal → Engine | `UPDATE_VISIBILITY` | `visual-delta` | Apply a bounded atomic batch of tile visibility changes. |
| Portal → Engine | `UNIT_MOVE` | `visual-delta` | Update a rendered unit position after portal-side game logic accepts movement. |
| Portal → Engine | `FOCUS_UNIT` | `visual-delta` | Focus the camera on a rendered unit. |
| Portal → Engine | `FOCUS_HEX` | `visual-delta` | Focus the camera on a hex coordinate. |
| Portal → Engine | `INPUT_CLICK` | `input-relay` | Relay a portal-relative pointer click for engine picking. |
| Portal → Engine | `INPUT_KEY` | `input-relay` | Relay supported camera key state. |
| Portal → Engine | `INPUT_WHEEL` | `input-relay` | Relay wheel delta for engine camera zoom. |
| Engine → Portal | `HEX_CLICKED` | `input-relay` | Report the resolved clicked hex and world-space intersection. |
| Engine → Portal | `HEX_HOVERED` | `input-relay` | Report the currently hovered hex. |
| Engine → Portal | `HEX_UNHOVERED` | `input-relay` | Clear portal hover state. |
| Engine → Portal | `ENGINE_READY` | `telemetry` | Complete the connection handshake with an explicit runtime context. |
| Engine → Portal | `ENGINE_PERF_METRIC` | `telemetry` | Report a versioned scene, first-frame, or steady-state metric schema. |
| Engine → Portal | `ENGINE_RENDER_DEBUG` | `telemetry` | Report opt-in renderer diagnostic snapshots. |

## Canonical unions

```typescript
type PortalToEngineMessage =
  | InitMapEvent
  | WorldgenPreviewEvent
  | UpdateOverlayEvent
  | UpdateUnitsEvent
  | UpdateSelectionEvent
  | UpdateVisibilityEvent
  | InputClickEvent
  | InputKeyEvent
  | InputWheelEvent
  | UnitMoveEvent
  | FocusUnitEvent
  | FocusHexEvent;

type EngineToPortalMessage =
  | HexClickedEvent
  | HexHoveredEvent
  | HexUnhoveredEvent
  | EngineReadyEvent
  | EnginePerfMetricEvent
  | EngineRenderDebugEvent;

type IpcMessage = PortalToEngineMessage | EngineToPortalMessage;
```

## Bootstrap lane

### `INIT_MAP`

Installs the current gameplay scene projection. The payload includes dimensions,
tile snapshots, units, optional city snapshots, active-player borders, selected
world-generation settings, optional overlays, and optional performance-capture
metadata.

```typescript
type InitMapEvent = WorldgenScenePayload & {
  type: "INIT_MAP";
};
```

The engine validates the payload and derives the GPU buffer locally through
`generateMapBuffer(width, height, mapData)`. In the production environment,
invalid payloads do not replace the current scene.

### `WORLDGEN_PREVIEW`

Installs a deterministic world-generation or pipeline-stage preview. Its scene
payload is intentionally the same shape as `INIT_MAP`; the extra fields preserve
preview intent for diagnostics and tooling.

```typescript
type WorldgenPreviewEvent = WorldgenScenePayload & {
  type: "WORLDGEN_PREVIEW";
  previewKind: "worldgen" | "stage";
  overlayLayerId?: WorldgenOverlayLayerId;
  stage?: WorldgenStageName;
};
```

## Visual-delta lane

### `UPDATE_OVERLAY`

Replaces or clears the four-floats-per-tile RGBA overlay without rebuilding the
scene.

```typescript
type UpdateOverlayEvent = {
  type: "UPDATE_OVERLAY";
  overlayColors?: Float32Array;
  overlayLayerId?: WorldgenOverlayLayerId;
};
```

### `UNIT_MOVE`

Updates the renderer's existing unit snapshot.

```typescript
type UnitMoveEvent = {
  type: "UNIT_MOVE";
  unitId: string;
  targetHexId: string;
};
```

`UNIT_MOVE` is not an engine-owned gameplay command. The portal first dispatches
the authoritative `MOVE_UNIT` command through `useGameStore`; this message only
projects an accepted position into the display process.

`UNIT_MOVE` remains the narrow animation-friendly position event. `/play` uses
`UPDATE_UNITS` for authoritative unit snapshots because movement also changes
movement points and other commands can add, remove, heal, or damage units.

### `UPDATE_UNITS`

Atomically replaces the renderer's complete unit projection without resending
terrain, cities, overlays, or world settings.

```typescript
type UpdateUnitsEvent = {
  type: "UPDATE_UNITS";
  units: readonly Unit[];
};
```

The delta is capped at 512 units. Larger unit projections use a full bootstrap;
bootstrap validation has its own 4,096-unit renderer safety budget.

### `UPDATE_SELECTION`

Selection is stateful presentation data and is deliberately separate from
camera focus.

```typescript
type UpdateSelectionEvent = {
  type: "UPDATE_SELECTION";
  selectedUnitId: string | null;
  selectedHexId: string | null;
};
```

Both references must exist in the active scene when non-null. Clearing either
selection is explicit through `null`.

### `UPDATE_VISIBILITY`

Applies an all-or-nothing batch of fog-of-war values (`0` unexplored, `1` fog,
`2` visible) while retaining unchanged tile objects.

```typescript
type UpdateVisibilityEvent = {
  type: "UPDATE_VISIBILITY";
  updates: readonly {
    hexId: string;
    visibility: 0 | 1 | 2;
  }[];
};
```

The batch is capped at 2,048 unique tiles. A larger update or a visibility-map
topology change falls back to the current authoritative bootstrap.

### `FOCUS_UNIT`

Requests a camera focus on a unit known to the current scene.

```typescript
type FocusUnitEvent = {
  type: "FOCUS_UNIT";
  unitId: string;
};
```

### `FOCUS_HEX`

Requests a camera focus on a flat-top axial coordinate.

```typescript
type FocusHexEvent = {
  type: "FOCUS_HEX";
  coord: { q: number; r: number };
};
```

## Input-relay lane

### Portal → Engine input

```typescript
type InputClickEvent = {
  type: "INPUT_CLICK";
  clientX: number;
  clientY: number;
};

type InputKeyEvent = {
  type: "INPUT_KEY";
  key: "ArrowLeft" | "ArrowRight" | "ArrowUp" | "ArrowDown";
  phase: "keydown" | "keyup";
};

type InputWheelEvent = {
  type: "INPUT_WHEEL";
  deltaY: number;
};
```

These messages bridge browser input that cannot naturally cross the
cross-origin iframe boundary. They control picking or camera presentation; they
do not give the engine authority over game rules.

### Engine → Portal picking results

```typescript
type HexClickedEvent = {
  type: "HEX_CLICKED";
  coord: { q: number; r: number };
  intersectPoint: { x: number; y: number; z: number };
};

type HexHoveredEvent = {
  type: "HEX_HOVERED";
  coord: { q: number; r: number };
};

type HexUnhoveredEvent = {
  type: "HEX_UNHOVERED";
};
```

The portal may turn a picking result into selection or a game command. The
engine itself never makes that decision.

## Telemetry lane

### `ENGINE_READY`

Signals that an engine runtime is listening. Production uses it to complete the
iframe handshake and flush the reconstructive bootstrap; sandbox emits the same
shape into its review log. The environment and render-profile context prevents
QA from mixing samples from different runtime surfaces.

```typescript
type EngineReadyEvent = {
  type: "ENGINE_READY";
  telemetryVersion: 1;
  phase: "runtime";
  readyAtEpochMs: number;
  context: {
    environment: "production" | "sandbox" | "studio";
    renderProfile: string;
    scenarioId?: string;
  };
};
```

The production portal accepts operational telemetry only from a trusted iframe
that reports the `production` environment. A new accepted readiness event starts
a new telemetry epoch, so performance phases from a prior iframe attempt are
not silently reused.

### `ENGINE_PERF_METRIC`

Reports bounded numeric measurements for a named scene. Every phase shares the
same version, timestamp, tile count, and runtime context. Phase metrics are not
an app-defined bag: each phase has required canonical fields.

```typescript
type EnginePerfMetricEvent = {
  type: "ENGINE_PERF_METRIC";
  telemetryVersion: 1;
  phase: "scene" | "first-frame" | "steady";
  sceneId: string;
  tileCount: number;
  capturedAtEpochMs: number;
  context: EngineTelemetryContext;
  metrics:
    | EngineScenePerfMetrics
    | EngineFirstFramePerfMetrics
    | EngineSteadyPerfMetrics;
};
```

| Phase | Required metrics | Meaning |
| :--- | :--- | :--- |
| `scene` | `portalPrepMs` | Portal preparation cost. Optional `snapshotMs`, `scenePreviewMs`, and `overlayMs` preserve the existing breakdown. |
| `first-frame` | `portalPrepMs`, `portalPreparedToFirstFrameMs`, `loadToPlayMs` | Separates portal work from elapsed time after preparation while retaining the established startup KPI. |
| `steady` | `sampleFrames`, `meanFrameMs`, `p95FrameMs`, `maxFrameMs`, `meanFps`, `longFrameThresholdMs`, `longFramePct` | Makes the sample size and long-frame threshold explicit so sandbox and `/play` results are comparable. |

The engine probe emits this contract from the shared viewport in both production
and sandbox. Sandbox adds `scenarioId`; production carries the active render
profile. The portal records accepted events in
`window.__CIV_ENGINE_TELEMETRY` and mirrors them into the existing
`window.__CIV_PLAY_PERF` probe so current QA scripts remain compatible.

### `ENGINE_RENDER_DEBUG`

Reports opt-in structured renderer diagnostics.

```typescript
type EngineRenderDebugEvent = {
  type: "ENGINE_RENDER_DEBUG";
  scope: "sceneFeatures" | "lowPolySceneProps" | "assetFetch";
  payload: Record<string, unknown>;
};
```

Debug payloads are presentation diagnostics only and must never become inputs to
the deterministic game state machine.

## Message flow

```text
Portal                                           Engine
  │                                                │
  ├── bootstrap: INIT_MAP / WORLDGEN_PREVIEW ─────►│
  ├── visual-delta: overlay / units / selection / visibility / focus ─►│
  ├── input-relay: click / key / wheel ───────────►│
  │◄─ input-relay: clicked / hovered / unhovered ──┤
  │◄─ telemetry: ready / perf / render-debug ──────┤
  │                                                │
```

## Ownership and validation rules

- The portal owns `GameState`, command dispatch, selection, and every gameplay
  decision.
- The engine owns rendering, animation, camera state, and picking only.
- A bootstrap message is the fallback whenever a delta cannot be safely applied.
- `/play` fingerprints structural scene state separately from units, selection,
  and visibility. Small changes use their state-oriented deltas; city/border
  changes and over-budget batches resend the authoritative bootstrap.
- While the renderer is disconnected, the portal retains only the latest
  bootstrap. It drops input and visual deltas so stale key, wheel, focus, or
  animation messages cannot replay after the readiness handshake.
- Runtime data begins as `unknown` at both `postMessage` boundaries. The
  canonical `parsePortalToEngineMessage()` and
  `parseEngineToPortalMessage()` parsers validate direction, lane, and full
  nested payloads before consumers can observe them.
- The engine installs one shared portal listener. Scene ingestion, click relay,
  and camera input subscribe to that parsed stream instead of maintaining
  separate raw `message` listeners or local payload guards.
- Production events must come from `window.parent` and the exact portal origin.
  The portal supplies its origin in the engine iframe URL; the engine
  cross-checks it against `document.referrer`. A production frame with no
  trustworthy origin remains unready. Engine output uses that same exact target
  origin rather than `*`.
- The portal likewise requires both the configured engine origin and the current
  iframe `WindowProxy` before accepting readiness or engine events, then applies
  the protocol-owned engine parser before updating connection or telemetry
  state.
- `packages/protocol/src/index.ts` is imported directly by portal and engine;
  local copies of active message shapes are contract drift.

## Engine fallback behavior

The engine reducer classifies scene-dependent messages before changing render
state:

| Condition | Result | Fallback |
| :--- | :--- | :--- |
| Malformed or untrusted message | Rejected before delivery to consumers. | Preserve the current scene; if none exists, remain in the loading state. |
| Valid bootstrap | Replace the scene after renderer-buffer validation. | Reset presentation focus and stop readiness retries. |
| Delta or relayed input before bootstrap | Ignore explicitly. | Await the next valid bootstrap. |
| Overlay length differs from `width × height × 4` | Ignore explicitly. | Preserve the current overlay and scene. |
| Unit snapshot exceeds its delta budget | Portal sends a bootstrap instead. | Full scene replacement is explicit and authoritative. |
| Unit snapshot contains an off-scene position | Ignore the entire snapshot. | Preserve every previously rendered unit. |
| Selection references an unknown unit or hex | Ignore the selection update. | Preserve current selection and scene state. |
| Visibility batch contains an unknown hex | Ignore the entire batch. | Preserve every current tile visibility value. |
| Visibility batch exceeds its budget or changes topology | Portal sends a bootstrap instead. | Full scene replacement carries the complete visibility projection. |
| Unit move references an unknown unit or target tile | Ignore explicitly. | Preserve the current scene; the next bootstrap is the recovery snapshot. |
| Focus references an unknown unit or hex | Ignore explicitly. | Preserve the current presentation state. |

Bootstrap parsing also enforces safe-integer dimensions and coordinates, a
bounded renderer tile and unit budgets, complete tile/unit/city shapes, coherent map keys
and entity references, finite typed overlay values, and valid optional scene
configuration. Accepted tiles receive one renderer normalization for omitted
visibility and elevation so GPU terrain and CPU overlays use the same fallback.

## Standalone environments

The engine supports three top-level environments:

- missing or unknown `?env=` values fall back to `sandbox`;
- `?env=sandbox` self-bootstraps a deterministic mock scene;
- `?env=studio` boots a minimal material fixture;
- `?env=production` waits for a validated bootstrap message.

Standalone fixtures may synthesize protocol messages, but must use the canonical
types and the same lane semantics as `/play`.

## Proposed sequence correlation

ADR-003 records a possible future `sequenceId` for request/response correlation.
It is not part of the active contract. Introduce it only when the portal must
await a specific engine acknowledgement, and update the source map, validators,
consumers, fixtures, and this document together.
