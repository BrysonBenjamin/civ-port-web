# Agent Instructions: Project Governance

## The Rule of Context

Before proposing any code changes or starting a task:

1. Read `/docs/adr/` to understand established architectural patterns.
2. Read `/docs/management/MANIFEST.md` for current project state and known debt.
3. Check `/docs/management/TASKS.md` for the current priority queue.

## Task Execution Protocol

- When starting a task, update its status in `TASKS.md` to `In-Progress`.
- If a shortcut is taken for speed, log it immediately in the `Technical Debt` table in `MANIFEST.md`.
- Upon task completion, move the item to `Completed` in `TASKS.md` and add a 1-sentence reasoning trace to `AUDIT_LOG.md`.

## Non-Negotiable Architecture Rules

These rules are enforced by ADRs — do not violate them:

| Rule | Source |
| :--- | :--- |
| `Math.random()` is **banned** in `packages/logic`. Use `PRNG.nextRandom(state.randomSeed)`. | ADR-001 |
| `state/store.ts` is **frozen** — never add inline action logic there. | ADR-002 |
| All shaders in `apps/engine` use **TSL nodes** from `three/tsl`, not GLSL. | ADR-006 |
| Hex coordinates are **flat-top axial** `(q, r)` everywhere. `HexId = "q,r"`. | ADR-007 |
| Actions must **never** import or call systems directly. | ADR-001 / pipeline doc |
| All state transitions use **spread operators**. Never mutate the previous state. | ADR-001 |

## Adding a New Action

1. Add the `Command` variant to `packages/logic/src/types.ts`
2. Create `packages/logic/src/actions/handlers/myAction.ts` implementing `GameAction<MyCommand>`
3. Register in `packages/logic/src/actions/registry.ts`

## Adding a New System

1. Create `packages/logic/src/systems/mySystem.ts` exporting `(state: GameState) => GameState`
2. Add to `SYSTEM_PIPELINE` in `packages/logic/src/systems/pipeline.ts`

## Environment Variables

The project requires the following env vars to be set for full functionality:

| Variable | Required By | Notes |
| :--- | :--- | :--- |
| `OPENAI_API_KEY` | `apps/portal/src/app/api/ai/route.ts` | AI Vibe Console streaming. Route stubs without it. |
| `NEXT_PUBLIC_ENGINE_URL` | `apps/portal/src/app/page.tsx` | Engine iframe URL. Defaults to `http://localhost:5173` (breaks in production). |

## Reference Docs

| Document | Description |
| :--- | :--- |
| `docs/adr/README.md` | ADR index — 7 architectural decisions |
| `docs/architecture/action-system-pipeline.md` | Full Command → GameState flow |
| `docs/architecture/buffer-specification.md` | Float32Array GPU buffer format |
| `docs/architecture/ipc-protocol.md` | Portal↔Engine postMessage protocol |
| `packages/logic/docs/logic-roadmap.md` | Planned migrations and future actions/systems |
| `packages/logic/tests/README.md` | Test strategy and planned coverage |
