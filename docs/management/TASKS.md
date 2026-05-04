# Task Management Summary
<!-- AUTO-GENERATED — do not edit by hand. Last regenerated: 2026-05-04 -->
<!-- Source: tasks/active/*.md · tasks/completed/*.md · backlog/*.md -->
<!-- If this file drifts, trust task frontmatter in /tasks/active and /tasks/completed. -->

Active Task IDs: **`T-L`** (Logic) · **`T-P`** (Portal) · **`T-E`** (Engine) · **`T-X`** (Cross-domain)
Historical Completed IDs: **`C-*`** (bootstrap / setup records only)

---

## Active Tracks Summary

| Domain | In-Progress | Blocked | Backlog |
| :----- | :---------- | :------ | :------ |
| **Logic** (`packages/logic`) | 1 | 4 | 5 |
| **Portal** (`apps/portal`) | 0 | 1 | 5 |
| **Engine** (`apps/engine`, `packages/math`) | 1 | 6 | 4 |
| **Cross** (shared / multi-domain) | 0 | 0 | 0 |
| **Total** | **2** | **11** | **14** |

---

## Logic Track — `packages/logic`

### 🟢 In-Progress

| ID | Title | Priority | Claimed By | Blocks | Updated |
| :--- | :--- | :--- | :--- | :--- | :--- |
| T-L101 | Expand shared terrain, feature, resource, and improvement taxonomy | high | a278/civ-port-web@HEAD | T-L102, T-L103, T-L104, T-L105, T-E102, T-E103, T-E105, T-E106 | 2026-04-30 |

### 🟠 Pending

_No pending Logic tasks._

### 🔴 Blocked

| ID | Title | Priority | Blocked By | Updated |
| :--- | :--- | :--- | :--- | :--- |
| T-L102 | Add builder harvest and clear actions for features and resources | high | T-L101 | 2026-04-30 |
| T-L103 | Unify and harden improvement placement validation | high | T-L101 | 2026-04-30 |
| T-L104 | Move improvement yield bonuses into a shared derived-yield pipeline | high | T-L101, T-L103 | 2026-04-30 |
| T-L105 | Extend strategic resource accumulation to the full resource roster | high | T-L101 | 2026-04-30 |

### 🟡 Backlog

| # | Priority | Title |
| :- | :------- | :---- |
| 1 | HIGH | Tech tree scaffold — `TechTree` data structure + `researchTech` command/handler |
| 2 | HIGH | Civic tree scaffold — `CivicTree` + `adoptCivic` command; unlocks policy slots |
| 3 | NORMAL | Religion system stub — `Religion` entity type in `types.ts`; no logic yet |
| 4 | NORMAL | Era progression tracker — `era: EraType` on `GameState`; advances on tech research |
| 5 | LOW | HexPath BFS utility — `hexPath(start, end, costFn)` in `utils/hexMath.ts` |

---

## Portal Track — `apps/portal`

### 🟢 In-Progress

_No Portal tasks currently in progress._

### 🟠 Pending

_No pending Portal tasks._

### 🔴 Blocked

| ID | Title | Priority | Blocked By | Linked Debt | Updated |
| :--- | :--- | :--- | :--- | :--- | :--- |
| T-P011 | Enable AI Vibe Console streaming via Vercel AI SDK | normal | `OPENAI_API_KEY` not provisioned | D-003 | 2026-04-28 |

**T-P011 unblock steps:** Add `OPENAI_API_KEY` to `.env.local`, uncomment `streamText` in `apps/portal/src/app/api/ai/route.ts`, remove hardcoded stub response, verify streaming end-to-end.

### 🟡 Backlog

| # | Priority | Title |
| :- | :------- | :---- |
| 1 | HIGH | Game HUD overlay — persistent HUD component showing turn, yields, selected unit stats |
| 2 | NORMAL | City detail panel — slide-out panel on city tile click (population, production, yields) |
| 3 | NORMAL | Unit action toolbar — contextual action buttons when a unit is selected |
| 4 | LOW | Minimap component — `<canvas>` top-down hex grid colored by terrain type |
| 5 | NORMAL | Game state inspector panel — dev-only raw `GameState` JSON tree (toggled via `?debug`) |

---

## Engine Track — `apps/engine`, `packages/math`

### 🟢 In-Progress

| ID | Title | Priority | Claimed By | Blocks | Updated |
| :--- | :--- | :--- | :--- | :--- | :--- |
| T-E100 | Architectural spike: hill elevation rendering strategy and elevation-data plumbing | high | a278/civ-port-web@HEAD | T-E101 | 2026-04-30 |

### 🟠 Pending

_No pending Engine tasks._

### 🔴 Blocked

| ID | Title | Priority | Blocked By | Updated |
| :--- | :--- | :--- | :--- | :--- |
| T-E101 | Expand terrain surfacing to exhaustive biome splats and hill-aware normals | high | T-E100 | 2026-04-30 |
| T-E102 | Expand feature instancing to exhaustive overlay coverage | high | T-L101 | 2026-04-30 |
| T-E103 | Add instanced 3D resource rendering for map resources | high | T-L101 | 2026-04-30 |
| T-E104 | Add antiquity site and shipwreck visual markers | normal | T-E103, T-L101 | 2026-04-30 |
| T-E105 | Render player-built improvements as tile meshes with suppression rules | high | T-L101, T-L103 | 2026-04-30 |
| T-E106 | Add camera-facing yield and resource billboard overlays | normal | T-L101 | 2026-04-30 |

### 🟡 Backlog

| # | Priority | Title |
| :- | :------- | :---- |
| 1 | NORMAL | Unit selection highlight — TSL ring material under selected unit; no GLSL |
| 2 | NORMAL | Camera bounds clamping — prevent pan beyond map bounding box extents |
| 3 | LOW | Smooth camera pan to selected unit — eased ~300ms animation on `FOCUS_UNIT` IPC |
| 4 | LOW | Terrain transition blending — TSL `mix()` node softening terrain edges |

---

## Cross Track — Shared / Multi-Domain

### 🟢 In-Progress

_No Cross-domain tasks currently in progress._

### 🟠 Pending

_No pending Cross-domain tasks._

### 🔴 Blocked

_No blocked Cross-domain tasks._

---

## Cross-Domain Dependencies

| ID | Domain | Title | Depends On | Blocks |
| :--- | :--- | :--- | :--- | :--- |
| T-L101 | Logic | Expand shared terrain, feature, resource, and improvement taxonomy | — | T-L102, T-L103, T-L104, T-L105, T-E102, T-E103, T-E105, T-E106 |
| T-L102 | Logic | Add builder harvest and clear actions for features and resources | T-L101 | — |
| T-L103 | Logic | Unify and harden improvement placement validation | T-L101 | T-E105 |
| T-L104 | Logic | Move improvement yield bonuses into a shared derived-yield pipeline | T-L101, T-L103 | — |
| T-L105 | Logic | Extend strategic resource accumulation to the full resource roster | T-L101 | — |
| T-E100 | Engine | Architectural spike: hill elevation rendering strategy and elevation-data plumbing | — | T-E101 |
| T-E101 | Engine | Expand terrain surfacing to exhaustive biome splats and hill-aware normals | T-E100 | — |
| T-E102 | Engine | Expand feature instancing to exhaustive overlay coverage | T-L101 | — |
| T-E103 | Engine | Add instanced 3D resource rendering for map resources | T-L101 | — |
| T-E104 | Engine | Add antiquity site and shipwreck visual markers | T-E103, T-L101 | — |
| T-E105 | Engine | Render player-built improvements as tile meshes with suppression rules | T-L101, T-L103 | — |
| T-E106 | Engine | Add camera-facing yield and resource billboard overlays | T-L101 | — |

---

## ✅ Completed (All Domains)

Sorted by `completed_date` descending.

| ID | Task | Domain | Priority | Completed | ADR Impact |
| :--- | :--- | :--- | :--- | :--- | :--- |
| T-E028 | Add a single-tile biome inspector scenario for terrain and feature tuning | Engine | high | 2026-04-30 | ADR-005, ADR-006, ADR-007 |
| T-E029 | Add animated water and shoreline treatment to the TSL terrain pipeline | Engine | high | 2026-04-30 | ADR-005, ADR-006 |
| T-E030 | Add procedural variation for plains, grassland, desert, and marsh terrain | Engine | normal | 2026-04-30 | ADR-005, ADR-006, ADR-007 |
| T-E019 | Unit mesh instanced rendering in UnitManager.tsx | Engine | high | 2026-04-29 | ADR-006, ADR-007 |
| T-E020 | Add fog-of-war shader layer to TileGrid.tsx | Engine | normal | 2026-04-29 | ADR-005, ADR-006 |
| T-E021 | Introduce a component-based sandbox scenario registry | Engine | high | 2026-04-29 | ADR-003, ADR-006, ADR-007 |
| T-E022 | Refactor SandboxRoot to use a Leva-driven scenario menu | Engine | normal | 2026-04-29 | ADR-003, ADR-006 |
| T-E023 | Add a dedicated FogOfWarScenario wrapper | Engine | normal | 2026-04-29 | ADR-005, ADR-006 |
| T-E024 | Add a dedicated UnitStressScenario wrapper | Engine | high | 2026-04-29 | ADR-006, ADR-007 |
| T-E025 | Build the cartographic parchment texture pipeline for fog-of-war rendering | Engine | high | 2026-04-29 | ADR-005, ADR-006 |
| T-E026 | Implement tri-planar parchment and fog-state visibility shading in TileGrid | Engine | high | 2026-04-29 | ADR-005, ADR-006, ADR-007 |
| T-E027 | Add procedural cloud or ink border transitions between parchment and explored terrain | Engine | normal | 2026-04-29 | ADR-005, ADR-006 |
| T-L011 | Implement city growth cap system via housing in growthSystem.ts | Logic | normal | 2026-04-29 | ADR-001 |
| T-X005 | Add a HousingCapScenario wrapper for sandbox logic integration | Cross | normal | 2026-04-29 | ADR-001, ADR-003, ADR-005 |
| T-E007 | Implement ADR-005 buffer expansion — 4→6 floats per tile (`elevation`, `featureType`) | Engine | high | 2026-04-28 | ADR-005 |
| T-E008 | Refactor `main.tsx` to route engine environments from the `env` query param | Engine | high | 2026-04-28 | ADR-003 |
| T-E009 | Extract shared `WebGPURenderer` configuration into a reusable engine utility | Engine | high | 2026-04-28 | ADR-006 |
| T-E010 | Build a Studio environment root with a single hex or 3×3 grid fixture | Engine | high | 2026-04-28 | ADR-005, ADR-006, ADR-007 |
| T-E011 | Integrate Leva into Studio for real-time splat threshold tuning | Engine | normal | 2026-04-28 | ADR-006 |
| T-E012 | Add Studio overlay toggles for `normalWorld` and `positionWorld` debug views | Engine | normal | 2026-04-28 | ADR-005, ADR-006 |
| T-E013 | Extract standalone mode into a Sandbox root with an IPC emulator sidebar | Engine | high | 2026-04-28 | ADR-003, ADR-005, ADR-007 |
| T-E014 | Add a reusable Sandbox map scenario registry for buffer and camera testing | Engine | normal | 2026-04-28 | ADR-005, ADR-007 |
| T-E015 | Add a Sandbox performance overlay for large scene workloads | Engine | normal | 2026-04-28 | ADR-005, ADR-006 |
| T-E016 | Strip debug tooling and mock boot logic from the production engine path | Engine | high | 2026-04-28 | ADR-003, ADR-006 |
| T-E017 | Hold the production engine in a loading state until `INIT_MAP` arrives | Engine | high | 2026-04-28 | ADR-003 |
| T-E018 | Integrate GLB feature assets for forest, rainforest, and mountain tiles | Engine | high | 2026-04-28 | ADR-005, ADR-006, ADR-007 |
| T-L004 | Migrate `createInitialState()` and `generateHexMap()` to `packages/logic` | Logic | high | 2026-04-28 | — |
| T-L005 | Wire `HEAL_PER_TURN` and growth threshold to import from `constants/index.ts` | Logic | low | 2026-04-28 | ADR-001 |
| T-L006 | Migrate `BASE_YIELDS` and `FEATURE_YIELD_BONUS` tables to `packages/logic` constants | Logic | normal | 2026-04-28 | ADR-001 |
| T-L008 | Implement `visibilitySystem.ts` (fog-of-war reveal) and add to `SYSTEM_PIPELINE` | Logic | normal | 2026-04-28 | ADR-005 |
| T-L009 | Implement `QUEUE_PRODUCTION` command and handler for city production queues | Logic | normal | 2026-04-28 | ADR-002 |
| T-L010 | Scaffold `modifiers/index.ts` into a real Effect/Requirement engine | Logic | normal | 2026-04-28 | ADR-002 |
| T-X004 | Normalize the shared portal-engine IPC contract before Sandbox emulator work | Cross | high | 2026-04-28 | ADR-003 |
| C-001 | Restructure `packages/logic/src/` from domain folders to functional layout | Logic | high | 2026-04-27 | ADR-002 |
| C-002 | Create `/docs/adr/` with ADRs ADR-001 through ADR-010 | Cross | high | 2026-04-27 | ADR-001 – ADR-010 |
| C-003 | Create `/docs/architecture/` reference docs | Cross | normal | 2026-04-27 | ADR-003, ADR-005 |
| C-004 | Create root `CLAUDE.md` with codebase guidance | Cross | high | 2026-04-27 | — |
| C-005 | Create `packages/logic/src/constants/index.ts` | Logic | normal | 2026-04-27 | ADR-001 |
| C-006 | Initialize `/docs/management/` governance system | Cross | high | 2026-04-27 | — |
| T-L001 | Vitest test harness — 45 tests across `placeDistrict`, adjacency, unit stacking | Logic | urgent | 2026-04-27 | ADR-008, ADR-009, ADR-010 |
| T-P002 | Replace hardcoded engine URL with `NEXT_PUBLIC_ENGINE_URL` env var | Portal | high | 2026-04-27 | ADR-003 |
| T-X003 | Create `.env.example` at repo root | Cross | high | 2026-04-27 | — |

---

## Backlog Queue

> Source: `backlog/*.md`. Items are converted to tasks daily at 8:47am PDT.

| Domain | Pending Items |
| :----- | :------------ |
| Logic (`packages/logic`) | 5 |
| Portal (`apps/portal`) | 5 |
| Engine (`apps/engine`, `packages/math`) | 4 |
| **Total** | **14** |
