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
| **Logic** (`packages/logic`) | — | T-L008 (needs T-E007) | T-L004 |
| **Portal** (`apps/portal`) | — | T-P011 (no API key) | T-P011 |
| **Engine** (`apps/engine`, `packages/math`) | — | T-E007 (coordinated PR only) | T-E007 |

---

## Logic Track — `packages/logic`

### 🟢 Sprint / In Progress

_No tasks currently in progress._

### 🟡 Backlog

| ID | Task | Linked Debt / ADR | Notes |
| :--- | :--- | :--- | :--- |
| T-L004 | Migrate `createInitialState()` and `generateHexMap()` from `apps/portal/src/store/useGameStore.ts` to `packages/logic/src/state/initial.ts` | D-001 | Unblocks logic package independence from portal. |
| T-L005 | Wire `HEAL_PER_TURN` and growth threshold in systems to import from `packages/logic/src/constants/index.ts` | D-006, D-007 | Deduplicate constants scattered across systems. |
| T-L006 | Migrate `BASE_YIELDS` and `FEATURE_YIELD_BONUS` tables to `packages/logic/src/constants/index.ts` | D-005 | Game balance data should live in the logic package, not the portal. |
| T-L008 | Implement `visibilitySystem.ts` (fog-of-war reveal) and add to `SYSTEM_PIPELINE` | D-008 | **Blocked by T-E007** — depends on ADR-005 buffer expansion for `visibility` field promotion. |
| T-L009 | Implement `QUEUE_PRODUCTION` command + handler for city production queues | Roadmap | Add `Command` variant → handler → registry. See checklist in `docs/architecture/action-system-pipeline.md`. |
| T-L010 | Scaffold `modifiers/index.ts` into a real Effect/Requirement engine (data-driven modifier application) | D-002, ADR-002 | Enables Civ6-style policy / wonder bonuses without touching action/system logic. Gates all ~277 modifier implementations in `TODO_custom_modifiers.md`. |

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

### 🔴 Blocked

| ID | Task | Blocked By | Notes |
| :--- | :--- | :--- | :--- |
| T-E007 | Implement ADR-005 buffer expansion: 4→6 floats per tile (add `elevation`, `featureType`) | Needs dedicated coordinated PR — cannot be partial | Breaks engine render if only one of the three files is updated: `packages/math/src/bufferMath.ts`, `apps/engine/src/TileGrid.tsx`, `apps/engine/src/renderer/compute/HeightmapCompute.ts`. |

### 🟡 Backlog

_No unblocked Engine tasks at this time._

---

## Cross-Domain Dependencies

| Dependency | Type | Notes |
| :--- | :--- | :--- |
| T-L008 waits on **T-E007** | Logic ← Engine | Visibility system needs 6-float buffer (ADR-005 v2) to promote `visibility` field out of the buffer. Cannot be implemented until buffer expansion ships. |

---

## ✅ Completed (All Domains)

| ID | Task | Domain | Completed | ADR Impact | Notes |
| :--- | :--- | :--- | :--- | :--- | :--- |
| T-L001 | Set up Vitest and write the 10 planned test modules in `packages/logic/tests/` | Logic | 2026-04-27 | ADR-008, ADR-009, ADR-010 | 45 tests passing across placeDistrict (11), adjacency yield solver (19), unit stacking (15). Sprints 1.1–1.3. |
| T-P002 | Replace hardcoded engine URL with `NEXT_PUBLIC_ENGINE_URL` env var in `apps/portal/src/app/page.tsx:31` | Portal | 2026-04-27 | ADR-003 | `process.env.NEXT_PUBLIC_ENGINE_URL \|\| "http://localhost:5173"`. |
| T-X003 | Create `.env.example` at repo root documenting `OPENAI_API_KEY` and `NEXT_PUBLIC_ENGINE_URL` | Cross | 2026-04-27 | — | Created at repo root with inline comments. |
| C-001 | Restructure `packages/logic/src/` from domain folders to functional layout | Logic | 2026-04-27 | ADR-002 | `combat/`, `economy/`, `movement/`, `core/`, `helpers/` → `actions/handlers/`, `systems/`, `state/`, `utils/`. All imports fixed; barrel updated. |
| C-002 | Create `/docs/adr/` with ADRs (ADR-001 through ADR-010) | Cross | 2026-04-27 | ADR-001 – ADR-010 | Nygard format. ADR-005 status: Proposed; all others: Accepted. README updated 2026-04-28. |
| C-003 | Create `/docs/architecture/` reference docs | Cross | 2026-04-27 | ADR-003, ADR-005 | `action-system-pipeline.md`, `buffer-specification.md`, `ipc-protocol.md`. |
| C-004 | Create root `CLAUDE.md` with codebase guidance | Cross | 2026-04-27 | All | Monorepo structure, architecture overview, naming conventions, workflow commands. |
| C-005 | Create `packages/logic/src/constants/index.ts` | Logic | 2026-04-27 | ADR-001 | Extracted `TERRAIN_MOVE_COST`, `XP_PER_ATTACK`, `HEAL_PER_TURN`, `MAX_ACTION_HISTORY`, etc. from inline literals. |
| C-006 | Initialize `/docs/management/` governance system | Cross | 2026-04-27 | — | `CLAUDE.md`, `MANIFEST.md`, `TASKS.md`, `AUDIT_LOG.md` created. |
