# Task Management

## 🟢 Active Sprint

| ID | Task | Linked Debt / ADR | Status | Notes |
| :--- | :--- | :--- | :--- | :--- |
| T-001 | Set up Vitest and write the 10 planned test modules in `packages/logic/tests/` | D-008 | Backlog | Highest-priority gap — state machine is untested. See `packages/logic/tests/README.md` for planned coverage. |
| T-002 | Replace hardcoded engine URL with `NEXT_PUBLIC_ENGINE_URL` env var in `apps/portal/src/app/page.tsx:31` | D-004 | Backlog | Single-line fix; blocking any non-localhost deployment. |
| T-003 | Create `.env.example` at repo root documenting `OPENAI_API_KEY` and `NEXT_PUBLIC_ENGINE_URL` | D-009 | Backlog | Required before any new developer can run the project end-to-end. |

---

## 🟡 Backlog

| ID | Task | Linked Debt / ADR | Notes |
| :--- | :--- | :--- | :--- |
| T-004 | Migrate `createInitialState()` and `generateHexMap()` from `apps/portal/src/store/useGameStore.ts` to `packages/logic/src/state/initial.ts` | D-001 | Unblocks logic package independence from portal. |
| T-005 | Wire `HEAL_PER_TURN` and growth threshold in systems to import from `packages/logic/src/constants/index.ts` | D-006, D-007 | Deduplicate constants scattered across systems. |
| T-006 | Migrate `BASE_YIELDS` and `FEATURE_YIELD_BONUS` tables to `packages/logic/src/constants/index.ts` | D-005 | Game balance data should live in the logic package, not the portal. |
| T-007 | Implement ADR-005 buffer expansion: 4→6 floats per tile (add `elevation`, `featureType`) | ADR-005 | Coordinated PR across `bufferMath.ts`, `TileGrid.tsx`, `HeightmapCompute.ts`. |
| T-008 | Implement `visibilitySystem.ts` (fog-of-war reveal) and add to `SYSTEM_PIPELINE` | D-008 | Depends on ADR-005 buffer expansion for `visibility` field promotion. |
| T-009 | Implement `QUEUE_PRODUCTION` command + handler for city production queues | Roadmap | Add `Command` variant → handler → registry. See checklist in `docs/architecture/action-system-pipeline.md`. |
| T-010 | Scaffold `modifiers/index.ts` into a real Effect/Requirement engine (data-driven modifier application) | D-002, ADR-002 | Enables Civ6-style policy / wonder bonuses without touching action/system logic. |
| T-011 | Enable AI Vibe Console streaming via Vercel AI SDK once `OPENAI_API_KEY` is available | D-003 | Uncomment `streamText` in `apps/portal/src/app/api/ai/route.ts`. |

---

## 🔴 Blocked / On Hold

| ID | Task | Blocked By | Notes |
| :--- | :--- | :--- | :--- |
| T-011 | AI Vibe Console streaming | `OPENAI_API_KEY` not provisioned | Route stubs a hardcoded response in the interim. |
| T-007 | ADR-005 buffer expansion | Needs dedicated coordinated PR — cannot be partial | Breaks engine render if only one of the three files is updated. |

---

## ✅ Completed

| ID | Task | Completed | Notes |
| :--- | :--- | :--- | :--- |
| C-001 | Restructure `packages/logic/src/` from domain folders to functional layout | 2026-04-27 | `combat/`, `economy/`, `movement/`, `core/`, `helpers/` → `actions/handlers/`, `systems/`, `state/`, `utils/`. All imports fixed; barrel updated. |
| C-002 | Create `/docs/adr/` with 7 ADRs (ADR-001 through ADR-007) | 2026-04-27 | Nygard format. ADR-005 status: Proposed; all others: Accepted. |
| C-003 | Create `/docs/architecture/` reference docs | 2026-04-27 | `action-system-pipeline.md`, `buffer-specification.md`, `ipc-protocol.md`. |
| C-004 | Create root `CLAUDE.md` with codebase guidance | 2026-04-27 | Monorepo structure, architecture overview, naming conventions, workflow commands. |
| C-005 | Create `packages/logic/src/constants/index.ts` | 2026-04-27 | Extracted `TERRAIN_MOVE_COST`, `XP_PER_ATTACK`, `HEAL_PER_TURN`, `MAX_ACTION_HISTORY`, etc. from inline literals. |
| C-006 | Initialize `/docs/management/` governance system | 2026-04-27 | This file. `CLAUDE.md`, `MANIFEST.md`, `TASKS.md`, `AUDIT_LOG.md` created. |
