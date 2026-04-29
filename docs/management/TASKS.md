# Task Management Summary
<!-- Agent-facing summary. Source of truth: /tasks/active/*.md -->
<!-- Completed records below also include historical C-* bootstrap entries. -->
<!-- If this file drifts, trust task frontmatter in /tasks/active and /tasks/completed. -->

Active Task IDs: **`T-L`** (Logic) · **`T-P`** (Portal) · **`T-E`** (Engine) · **`T-X`** (Cross-domain)
Historical Completed IDs: **`C-*`** (bootstrap / setup records only)

---

## Active Tracks Summary

| Domain | Active Tasks | Blocked | Next Up |
| :----- | :----------- | :------ | :------ |
| **Logic** (`packages/logic`) | — | — | — |
| **Portal** (`apps/portal`) | — | T-P011 (no API key) | T-P011 |
| **Engine** (`apps/engine`, `packages/math`) | — | — | — |

---

## Logic Track — `packages/logic`

### 🟢 Sprint / In Progress

_No tasks currently in progress._

### 🟡 Backlog

_No unblocked Logic backlog tasks at this time._

---

## Portal Track — `apps/portal`

### 🟢 Sprint / In Progress

_No tasks currently in progress._

### 🔴 Blocked

| ID | Task | Blocked By | Notes |
| :--- | :--- | :--- | :--- |
| T-P011 | Enable AI Vibe Console streaming via Vercel AI SDK | `OPENAI_API_KEY` not provisioned | Uncomment `streamText` in `apps/portal/src/app/api/ai/route.ts`. Route stubs a hardcoded response in the interim. |

### 🟡 Backlog

_No unblocked Portal tasks at this time._

---

## Engine Track — `apps/engine`, `packages/math`

_No active Engine tasks at this time._

---

## Cross-Domain Dependencies

_No active cross-domain blockers._

---

## ✅ Completed (All Domains)

| ID | Task | Domain | Completed | ADR Impact | Notes |
| :--- | :--- | :--- | :--- | :--- | :--- |
| T-L001 | Set up Vitest and write the 10 planned test modules in `packages/logic/tests/` | Logic | 2026-04-27 | ADR-008, ADR-009, ADR-010 | 45 tests passing across placeDistrict (11), adjacency yield solver (19), unit stacking (15). Sprints 1.1–1.3. |
| T-E008 | Integrate GLB feature assets for forest, rainforest, and mountain tiles | Engine | 2026-04-28 | ADR-005, ADR-006, ADR-007 | Added instanced GLB feature rendering for woods, rainforest, and mountains, committed the feature assets, extended terrain palette feature colors, and verified with engine typecheck/build. |
| T-E007 | Implement ADR-005 buffer expansion: 4→6 floats per tile (add `elevation`, `featureType`) | Engine | 2026-04-28 | ADR-005 | Expanded the shared buffer to 6 floats, updated `TileGrid.tsx` to consume the new stride, and reconciled the engine docs with the current TSL-only renderer checkout. |
| T-L004 | Migrate `createInitialState()` and `generateHexMap()` from `apps/portal/src/store/useGameStore.ts` to `packages/logic/src/state/initial.ts` | Logic | 2026-04-28 | — | Moved cold-start state generation into `@civ/logic` and bundled the yield-table migration. |
| T-L005 | Wire `HEAL_PER_TURN` and growth threshold in systems to import from `packages/logic/src/constants/index.ts` | Logic | 2026-04-28 | ADR-001 | Removed duplicated system constants in favor of shared logic-package exports. |
| T-L006 | Migrate `BASE_YIELDS` and `FEATURE_YIELD_BONUS` tables to `packages/logic/src/constants/index.ts` | Logic | 2026-04-28 | ADR-001 | Closed after verification because the migration had already landed as part of `T-L004`. |
| T-L008 | Implement `visibilitySystem.ts` (fog-of-war reveal) and add to `SYSTEM_PIPELINE` | Logic | 2026-04-28 | ADR-005 | Added the visibility system, wired it into the pipeline, and seeded initial per-player visibility from starting units. |
| T-L009 | Implement `QUEUE_PRODUCTION` command + handler for city production queues | Logic | 2026-04-28 | ADR-002 | Added queue action/handler wiring plus end-turn queue progression in `productionSystem.ts`. |
| T-L010 | Scaffold `modifiers/index.ts` into a real Effect/Requirement engine (data-driven modifier application) | Logic | 2026-04-28 | ADR-002 | Added a registry-driven modifier mounting layer and wired it into the end-turn pipeline. |
| T-P002 | Replace hardcoded engine URL with `NEXT_PUBLIC_ENGINE_URL` env var in `apps/portal/src/app/page.tsx:31` | Portal | 2026-04-27 | ADR-003 | `process.env.NEXT_PUBLIC_ENGINE_URL \|\| "http://localhost:5173"`. |
| T-X003 | Create `.env.example` at repo root documenting `OPENAI_API_KEY` and `NEXT_PUBLIC_ENGINE_URL` | Cross | 2026-04-27 | — | Created at repo root with inline comments. |
| C-001 | Restructure `packages/logic/src/` from domain folders to functional layout | Logic | 2026-04-27 | ADR-002 | `combat/`, `economy/`, `movement/`, `core/`, `helpers/` → `actions/handlers/`, `systems/`, `state/`, `utils/`. All imports fixed; barrel updated. |
| C-002 | Create `/docs/adr/` with ADRs (ADR-001 through ADR-010) | Cross | 2026-04-27 | ADR-001 – ADR-010 | Nygard format. ADR-005 status updated to Accepted after T-E007 shipped. |
| C-003 | Create `/docs/architecture/` reference docs | Cross | 2026-04-27 | ADR-003, ADR-005 | `action-system-pipeline.md`, `buffer-specification.md`, `ipc-protocol.md`. |
| C-004 | Create root `CLAUDE.md` with codebase guidance | Cross | 2026-04-27 | All | Monorepo structure, architecture overview, naming conventions, workflow commands. |
| C-005 | Create `packages/logic/src/constants/index.ts` | Logic | 2026-04-27 | ADR-001 | Extracted `TERRAIN_MOVE_COST`, `XP_PER_ATTACK`, `HEAL_PER_TURN`, `MAX_ACTION_HISTORY`, etc. from inline literals. |
| C-006 | Initialize `/docs/management/` governance system | Cross | 2026-04-27 | — | `CLAUDE.md`, `MANIFEST.md`, `TASKS.md`, `AUDIT_LOG.md` created. |
