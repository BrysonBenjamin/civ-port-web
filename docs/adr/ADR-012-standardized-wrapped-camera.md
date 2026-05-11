# ADR-012: Standardized Wrapped Camera as Canonical Production Camera

**Date**: 2026-05-11
**Status**: Accepted

## Context

The engine renderer runs inside a cross-origin `<iframe>` embedded by the portal. A camera for the strategy game view must:

- Navigate a 2D-ish top-down hex map — not free 3D orbit
- Support east-west world wrapping: seamless pan past the map edge when `isWrapped=true`
- Work across the iframe boundary — keyboard events do not cross JS window contexts
- Remain decoupled from the portal's UI controls (sidebar sliders, links, etc.)

Two approaches were available:

1. **OrbitControls default** — drag-to-rotate, drag-to-pan, scroll-to-zoom. Designed for free 3D exploration; unsuitable for top-down strategy map navigation.
2. **`StandardizedCameraController` (`standardizedWrapped` mode)** — arrow-key pan, scroll-to-zoom, fixed viewing angle, wrap-aware horizontal movement. Designed specifically for this game's hex map perspective.

An additional constraint: the portal and engine run in separate JavaScript contexts (different `window` objects across iframe origins). The engine's `window.addEventListener('keydown')` listener is unreachable from the portal page. Raw keyboard events must be bridged via IPC.

## Decision

`standardizedWrapped` mode, driven by `StandardizedCameraController`, is the **only** camera used in production portal contexts. The following architecture implements this end-to-end:

**Engine — `ProductionRoot.tsx`**
`buildViewportPreset(sceneData)` always returns `cameraPolicy: { mode: 'standardizedWrapped', ... }`. `EngineViewport` receives this policy, mounts `StandardizedCameraController`, and disables OrbitControls pan/rotate (`enablePan={false}`, `enableRotate={false}`). Scroll-to-zoom is retained via OrbitControls' default `enableZoom`.

**Portal — `apps/portal/src/app/play/page.tsx`**
A `keydown`/`keyup` listener on the portal's `window` intercepts the four arrow keys. When the focused element is NOT an interactive control (input, select, textarea, button), it calls `e.preventDefault()` to suppress page scroll and posts `{ type: 'INPUT_KEY', key, phase }` to `iframeRef.current.contentWindow`.

**IPC — `packages/protocol/src/index.ts`**
`InputKeyEvent` (`type: 'INPUT_KEY'`) is a member of `PortalToEngineMessage`. It carries the key name (`ArrowLeft` | `ArrowRight` | `ArrowUp` | `ArrowDown`) and phase (`keydown` | `keyup`).

**Engine — `StandardizedCameraController`**
A `window.addEventListener('message', ...)` effect inside the controller handles `INPUT_KEY` messages and directly mutates `keyStateRef.current`. `useFrame` reads `keyStateRef` every tick to drive scalar camera movement. When `wrapEastWest` is true, horizontal movement past the map edge teleports the camera to the equivalent position on the opposite side.

**Initialization robustness**
`StandardizedCameraController` lazily initializes its scalar position state (`actualScalarsRef`, `desiredScalarsRef`) inside `useFrame` the first time `controls` and `frame` are both available. This handles the race between React's `useEffect` scheduling and R3F's RAF loop: if the setup effect fires after the first frame, the lazy init seeds the scalars from the current camera target and movement begins the following frame.

## Consequences

**Positive**
- Arrow keys pan the map from anywhere on the portal page — no click-to-focus on the canvas required.
- No accidental camera rotation; the fixed viewing angle is enforced.
- Wrap-aware panning works end-to-end when `isWrapped=true`.
- The `INPUT_KEY` IPC pattern generalizes: future key bindings (e.g., zoom hotkeys) follow the same channel without touching OrbitControls.
- Sidebar interactive elements (sliders, selects) retain their own arrow key behavior — the portal guard skips forwarding when an interactive element is focused.

**Constraints and trade-offs**
- Every portal page that embeds the engine must wire the `INPUT_KEY` forwarder to get arrow key navigation. The `/play` page does this; future game pages must replicate the pattern.
- Mouse drag does nothing on the map. This is intentional but may surprise users expecting OrbitControls behavior; onboarding or tooltip copy should communicate "use arrow keys to pan."
- Scroll zoom is handled by OrbitControls (still mounted, zoom-only). Pitch or altitude control would require extending `StandardizedCameraController`.
- The cross-origin iframe constraint is permanent for as long as the portal and engine run on different origins. The `INPUT_KEY` bridge cannot be replaced with direct event forwarding.
