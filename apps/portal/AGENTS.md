<!-- BEGIN:nextjs-agent-rules -->
# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.
<!-- END:nextjs-agent-rules -->

# Portal Agent Context (`apps/portal`)

## Commands

```bash
pnpm dev          # start Next.js dev server (port 3000)
pnpm build        # next build 2>&1 | tail -30
pnpm lint         # lint portal only
pnpm typecheck    # type-check portal only
pnpm test         # run portal Vitest coverage for runtime/component behavior
pnpm test:e2e     # run portal Playwright smoke tests
```

For `/play` work, prefer `pnpm dev:play` from the repo root so the engine
iframe on `localhost:5173` is available alongside the portal shell.

## Canvas Hierarchies (Two Exist)

There are **two** canvas/rendering systems — do not confuse them:

| Path | Status | Purpose |
|------|--------|---------|
| `src/components/canvas/` | **Newer** — with design system | Active game board (HexGrid, Scene, EntityFactory) |
| `src/components/` + `src/visuals/` | **Legacy** | Older components — check before adding to these |

Key files in the newer system:
- `src/components/canvas/design/DesignTokens.ts` — visual constants
- `src/components/canvas/HexGrid.tsx` — hex board renderer
- `src/components/canvas/Scene.tsx` — Three.js scene root
- `src/components/canvas/EntityFactory.tsx` — spawns game entities
- `src/components/canvas/design/VisualRegistry.ts` — asset→visual mapping
- `src/components/Stage.tsx`, `src/components/HexMap.tsx` — legacy equivalents

## Store Architecture

Two Zustand stores — never conflate them:

| Store | File | Purpose |
|-------|------|---------|
| **Logic bridge** | `src/store/useGameStore.ts` | Holds `GameState`, `selectedUnitId`; exposes `dispatch(command)` → `produceNextState` |
| **Camera / 60fps** | `src/store/gameStore.ts` | Camera position, entity render state — no game logic |

Rule: **game logic never goes in `gameStore.ts`**. Dispatch commands only via `useGameStore.dispatch()`.
The store bridge is the one place in the portal that intentionally wraps `@civ/logic` for React consumers.

## IPC Boundary

The portal communicates with the engine iframe via `window.postMessage`:

- **Send**: `IpcMessage` from `@civ/protocol` — e.g. `INIT_MAP` with map data + units
- **Receive**: `HEX_CLICKED { coord, intersectPoint }` events from engine
- Portal UI, route handlers, and iframe layers should not import `@civ/logic` directly — go through `src/store/useGameStore.ts`

@docs/architecture/ipc-protocol.md

## Domain Rules Checklist

Before merging any portal PR:

- [ ] Portal UI, route handlers, and iframe layers use `useGameStore.ts` as the only `@civ/logic` bridge
- [ ] Camera/render state in `gameStore.ts`, not `useGameStore.ts` (ADR-004)
- [ ] IPC messages use `IpcMessage` union from `@civ/protocol` (ADR-003)
- [ ] Env vars via `process.env.NEXT_PUBLIC_*` — no hardcoded URLs

## Environment Variables

| Variable | Notes |
|----------|-------|
| `NEXT_PUBLIC_ENGINE_URL` | Engine iframe URL — defaults to `http://localhost:5173` |
| `OPENAI_API_KEY` | AI Vibe Console — stub route works without it |

## New Ideas

Append discoveries and improvement ideas to `backlog/portal.md` — see `docs/management/AGENTS.md` for the backlog item format. Pending items can later be promoted into `tasks/active/` during triage.

## Task ID

Portal tasks use the `T-P` prefix. See `tasks/active/` for open work.
