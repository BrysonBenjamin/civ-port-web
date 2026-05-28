# Agent Instructions: Project Governance

## The Rule of Context

Before proposing any code changes or starting a task:

1. Read `/docs/adr/` to understand established architectural patterns.
2. Read `/docs/management/MANIFEST.md` for current project state and known debt.
3. Check `tasks/active/` for the current priority queue (or `docs/management/TASKS.md` for a daily summary).

## Task Execution Protocol

- Active task IDs use domain prefixes: **`T-L`** (Logic), **`T-P`** (Portal), **`T-E`** (Engine), **`T-X`** (Cross-domain). Historical completed bootstrap records may use **`C-*`**.
- Task source of truth lives in `tasks/active/*.md` — one file per task, YAML frontmatter + description.
- When starting a task, set `claimed_by: <worktree-branch>` and `status: in-progress` in its file.
- If a shortcut is taken for speed, log it immediately in the `Technical Debt` table in `MANIFEST.md`.
- Upon task completion:
  - Move file from `tasks/active/` to `tasks/completed/`
  - Set `status: done` and add `completed_date`
  - Add `adr_impact` — which ADRs the task implements, validates, or depends on
  - Add a 1-sentence reasoning trace to `AUDIT_LOG.md` with the ADR number(s) referenced
- `docs/management/TASKS.md` is a checked-in summary. If it drifts, trust task frontmatter in `tasks/active/` and `tasks/completed/`.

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

## Per-Domain Work Checklists

Use these before merging any PR. Each item maps to an enforced ADR.

### Branch Checklist (all domains)

Before opening any PR:

- [ ] Feature branch was based from `develop`, not `main`
- [ ] PR targets `develop` (not `main`) — only `develop → main` promotions skip this
- [ ] `pnpm typecheck && pnpm lint` pass with no new errors
- [ ] `cd packages/logic && pnpm test` passes (if logic package was touched)

### Logic Track (`packages/logic`)

- [ ] No `Math.random()` — use `PRNG.nextRandom()` from `utils/prng.ts` (ADR-001)
- [ ] No state mutation — spread operators only (ADR-001)
- [ ] New actions registered in `actions/registry.ts` (ADR-002)
- [ ] New systems added to `SYSTEM_PIPELINE` in `systems/pipeline.ts`
- [ ] Constants sourced from `constants/index.ts`, not inline literals (ADR-001)
- [ ] No browser APIs, React, or `Math.random()` imports anywhere in the package

### Portal Track (`apps/portal`)

- [ ] Portal UI, route handlers, and iframe layers use `useGameStore.ts` as the only `@civ/logic` bridge
- [ ] Camera/render state lives in `gameStore.ts`, not `useGameStore.ts` (ADR-004)
- [ ] IPC messages use `IpcMessage` union from `@civ/protocol` (ADR-003)
- [ ] Env vars referenced via `process.env.NEXT_PUBLIC_*` — no hardcoded URLs

### Engine Track (`apps/engine`, `packages/math`)

- [ ] Shaders use TSL nodes from `three/tsl` — no GLSL `ShaderMaterial` (ADR-006)
- [ ] Hex world projections use flat-top axial formula: `x = 1.5 * q * SIZE`, `z = √3 * (r + q/2) * SIZE` (ADR-007)
- [ ] Buffer layout matches ADR-005 v3: 8 floats/tile `[q, r, terrainType, elevation, featureType, visibility, edgeMask, resourceId]`
- [ ] Engine material shaders stay in TSL; this checkout currently ships no standalone WGSL compute module (ADR-006)
- [ ] Engine stays display-only: no command resolution, validation ownership, or game-state mutation; helper-only imports do not change that boundary

## Adding a New Action

1. Add the `Command` variant to `packages/logic/src/types.ts`
2. Create `packages/logic/src/actions/handlers/myAction.ts` implementing `GameAction<MyCommand>`
3. Register in `packages/logic/src/actions/registry.ts`

## Adding a New System

1. Create `packages/logic/src/systems/mySystem.ts` exporting `(state: GameState) => GameState`
2. Add to `SYSTEM_PIPELINE` in `packages/logic/src/systems/pipeline.ts`

## Modifier Implementation Protocol

The ~277 planned modifiers are catalogued in `docs/management/TODO_custom_modifiers.md`.

**Do not implement individual modifiers until T-L010 (modifiers engine scaffold) is complete.** The `modifiers/index.ts` Effect/Requirement engine must be live before any modifier IDs from the backlog are wired up.

Priority order once T-L010 ships:
1. **Charge Systems** — Builder, Missionary, Apostle, Archaeologist, Military Engineer
2. **Movement Overrides** — Helicopter terrain ignore, Spy city-travel mechanics
3. **Aura Systems** — Medic, Supply Convoy, Anti-Air
4. **Regional Yields** — Great Person points, 6-tile broadcast (Zoo, Factory)
5. **Eureka / Inspiration Triggers** — 46 tech triggers, 20+ civic triggers

## Backlog Protocol

The `backlog/` folder is the pre-triage queue. Use it to capture ideas and discoveries without creating a full task file. Pending items can later be promoted into `tasks/active/` during triage.

**Writing to the backlog:**
- Append `- [ ] [PRIORITY] **Title** — Description. (linked-ids)` to the correct domain file
- Use `##` category headers to group related items
- Do NOT check off, delete, or reorder existing items
- Do NOT create task files directly for casual idea capture — backlog promotion happens separately during triage

**Format:**
```
- [ ] [HIGH] **Short title** — What needs to be done and why. Acceptance criteria if known. (`ADR-001`, `D-003`)
```

**Which file to use:**
- `backlog/logic.md` — packages/logic changes (T-L* tasks)
- `backlog/portal.md` — apps/portal changes (T-P* tasks)
- `backlog/engine.md` — apps/engine or packages/math changes (T-E* tasks)

When an item is promoted, mark it `[x]` with its assigned task ID and move it to `backlog/archive/{domain}.md`.

---

## Environment Variables

The project requires the following env vars to be set for full functionality:

| Variable | Required By | Notes |
| :--- | :--- | :--- |
| `OPENAI_API_KEY` | `apps/portal/src/app/api/ai/route.ts` | AI Vibe Console streaming. Route stubs without it. |
| `NEXT_PUBLIC_ENGINE_URL` | `apps/portal/src/app/page.tsx` | Engine iframe URL. Defaults to `http://localhost:5173` (breaks in production). |

## Reference Docs

| Document | Description |
| :--- | :--- |
| `docs/adr/README.md` | ADR index — 10 architectural decisions with domain + task linkage |
| `docs/architecture/action-system-pipeline.md` | Full Command → GameState flow |
| `docs/architecture/buffer-specification.md` | Float32Array GPU buffer format |
| `docs/architecture/ipc-protocol.md` | Portal↔Engine postMessage protocol |
| `packages/logic/docs/logic-roadmap.md` | Planned migrations and future actions/systems |
| `packages/logic/tests/README.md` | Test strategy and planned coverage |
| `docs/management/TODO_custom_modifiers.md` | ~277 modifier/trigger backlog for Buildings, Units, Technologies, Civics |
