# ADR-003: Two-Process Portal/Engine Split
**Date**: 2026-04-26
**Status**: Accepted

## Context

The project has two distinct runtime concerns:

1. **Game UI and logic** — Next.js 16 / React 19 page that shows the HUD,
   dispatches commands, and manages Zustand state. Requires SSR-compatible
   build tooling (Webpack/Turbopack via Next.js).

2. **3D renderer** — WebGPU-based hex map rendered via Three.js WebGPU and
   React Three Fiber. Requires a Vite build (fast HMR, `esnext` target),
   `three/webgpu` imports, and direct GPU buffer access. Cannot run in an
   SSR context.

Combining both into one Next.js app would mean:
- Fighting SSR for all WebGPU / Three.js code
- Sharing one Vite/Webpack build target (impossible — they conflict)
- Coupling the rendering pipeline's update rate to the React render cycle

## Decision

The portal (`apps/portal`) and engine (`apps/engine`) are **separate processes**
with separate build pipelines:

- **Portal**: Next.js 16, runs on port 3000. Owns game state and UI.
- **Engine**: Vite 8 / React Three Fiber, runs on port 5173. Owns the 3D scene.

Communication crosses the process boundary via `window.postMessage`, using the
`IpcMessage` discriminated union from `@civ/protocol`:

```
Portal → Engine:   INIT_MAP, INPUT_CLICK, UNIT_MOVE
Engine → Portal:   HEX_CLICKED
```

The engine is embedded as an `<iframe>` in the portal, or runs standalone
(it self-bootstraps a 64×64 mock map when `window.top === window.self`).

Full type signatures: see `packages/protocol/src/index.ts` and
`docs/architecture/ipc-protocol.md`.

The production `/play` route must build `INIT_MAP` from the current
`GameState.map`; worldgen analysis snapshots may retain diagnostics but are not
alternate live worlds. `WORLDGEN_PREVIEW` is reserved for explicit tooling and
stage inspection, and must not silently replace gameplay authority.

### Proposed: sequenceId (not yet implemented)

For async request/response correlation (e.g., portal awaits engine
acknowledgement of `UNIT_MOVE`), a `sequenceId: number` field could be added
to each `IpcMessage`. The engine would echo the `sequenceId` in its response,
allowing the portal to match responses to pending requests.

This is not currently implemented. When needed, add to `@civ/protocol` and
update both the portal's `postMessage` call and the engine's message handler
in `App.tsx`.

## Consequences

**Easier:**
- Each app uses its optimal build tool with no conflicts.
- The engine can be iterated independently (open port 5173 directly).
- WebGPU / `three/webgpu` imports never touch the SSR build path.

**Harder:**
- Cross-process calls add latency (postMessage round-trip vs. a function call).
- Both apps must be running simultaneously for the full product to work.
- Type safety across the postMessage boundary depends on `@civ/protocol` being
  kept in sync with both sides' handlers.
