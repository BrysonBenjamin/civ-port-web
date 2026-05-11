---
id: T-X010
domain: cross
title: Fix StandardizedCameraController + INPUT_KEY IPC end-to-end
status: done
priority: high
depends_on: []
blocks: []
claimed_by: keen-mahavira-910761
linked_debt: []
linked_adr: [ADR-012, ADR-003, ADR-006]
created: 2026-05-11
updated: 2026-05-11
completed_date: 2026-05-11
---

# T-X010: Fix StandardizedCameraController + INPUT_KEY IPC End-to-End

Fix the `standardizedWrapped` camera so arrow-key navigation actually works in
production portal contexts, and polish the /play playground during the process.

## Root Cause

`StandardizedCameraController`'s `useFrame` guards on `actualScalarsRef.current`
being non-null. The init `useEffect` that sets the scalars races with R3F's RAF
loop and can early-return if `controlsRef.current` hasn't populated yet, leaving
scalars null permanently. A secondary bug: the lazy-init seed read from
`controls.target` (always `[0,0,0]` at mount time in OrbitControls) instead of
the actual map center passed via `fallbackCameraTarget`.

## Changes Shipped

### `apps/engine/src/environments/shared/EngineViewport.tsx`

- **Lazy-init in `useFrame`**: when `controls` is available but scalars are null,
  seeds `actualScalarsRef`/`desiredScalarsRef` from `fallbackCameraTarget[0/2]`,
  then immediately calls `controls.target.set()`, `camera.position.set()`,
  `camera.lookAt()`, `controls.update()` so the camera is at the map center on
  the next frame.
- **Scroll-wheel zoom restored**: removed `enabled={cameraPolicy?.mode !==
  'standardizedWrapped'}` from OrbitControls; kept `enablePan={false}` and
  `enableRotate={false}` conditional. Zoom (dolly) now works in standardizedWrapped.
- **Shadow map halved**: `shadow-mapSize` reduced from `2048×2048` to `1024×1024`
  on the directional light. Eliminates ~60ms RAF violations caused by the full
  shadow pass rendering 2304-tile instancedMesh twice per frame.

### `apps/portal/src/app/play/page.tsx`

- Removed `showCornerMarkers` state and all uses — the edge-overlay corner dot
  debug was removed from the /play UI.

### `apps/portal/src/components/MapgenSidebar.tsx`

- Removed `showCornerMarkers` prop, state, and toggle control from the sidebar.

### `docs/adr/ADR-012-standardized-wrapped-camera.md` (new)

Documents `standardizedWrapped` as the canonical production camera, the
INPUT_KEY IPC bridge, and the lazy-init robustness pattern.

### `docs/adr/README.md`

Added ADR-012 row to the index table.

## Acceptance Criteria (met)

- Arrow keys pan the map from the portal page without clicking the canvas first
- Scroll wheel zooms (dolly) the camera in/out
- Sidebar interactive elements (sliders, selects) retain their own arrow key behavior
- No corner dot overlays on /play
- `pnpm typecheck` passes clean
