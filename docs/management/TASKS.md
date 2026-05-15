# Task Management Summary
<!-- AUTO-GENERATED — do not edit by hand. Last regenerated: 2026-05-15 -->
<!-- Source: tasks/active/*.md · tasks/completed/*.md · backlog/*.md -->
<!-- If this file drifts, trust task frontmatter in /tasks/active and /tasks/completed. -->

Active Task IDs: **`T-L`** (Logic) · **`T-P`** (Portal) · **`T-E`** (Engine) · **`T-X`** (Cross-domain)
Historical Completed IDs: **`C-*`** (bootstrap / setup records only)

---

## Active Tracks Summary

| Domain | In-Progress | Pending | Blocked | Backlog |
| :----- | :---------- | :------ | :------ | :------ |
| **Logic** (`packages/logic`) | 0 | 0 | 2 | 1 |
| **Portal** (`apps/portal`) | 0 | 1 | 1 | 0 |
| **Engine** (`apps/engine`, `packages/math`) | 0 | 0 | 5 | 8 |
| **Cross** (shared / multi-domain) | 0 | 0 | 0 | 0 |
| **Total** | **0** | **1** | **8** | **9** |

---

## Logic Track — `packages/logic`

### 🟢 In-Progress

_No Logic tasks currently in progress._

### 🟠 Pending

_No pending Logic tasks._

### 🔴 Blocked

| ID | Title | Priority | Blocked By | Updated |
| :--- | :--- | :--- | :--- | :--- |
| T-L104 | Move improvement yield bonuses into a shared derived-yield pipeline | high | T-L101, T-L103 | 2026-04-30 |
| T-L109 | Add natural wonder registry and tile override architecture | high | T-L108 | 2026-05-05 |

### 🟡 Backlog

_1 pending item in `backlog/logic.md`. Run triage to promote to tasks._

---

## Portal Track — `apps/portal`

### 🟢 In-Progress

_No Portal tasks currently in progress._

### 🟠 Pending

| ID | Title | Priority | Depends On | Updated |
| :--- | :--- | :--- | :--- | :--- |
| T-P015 | Minimap component | low | — | 2026-05-03 |

### 🔴 Blocked

| ID | Title | Priority | Blocked By | Linked Debt | Updated |
| :--- | :--- | :--- | :--- | :--- | :--- |
| T-P011 | Enable AI Vibe Console streaming via Vercel AI SDK | normal | `OPENAI_API_KEY` not provisioned | D-003 | 2026-04-28 |

**T-P011 unblock steps:** Add `OPENAI_API_KEY` to `.env.local`, uncomment `streamText` in `apps/portal/src/app/api/ai/route.ts`, remove hardcoded stub response, verify streaming end-to-end.

### 🟡 Backlog

_No Portal backlog items._

---

## Engine Track — `apps/engine`, `packages/math`

### 🟢 In-Progress

_No Engine tasks currently in progress._

### 🟠 Pending

_No pending Engine tasks._

### 🔴 Blocked

| ID | Title | Priority | Blocked By | Updated |
| :--- | :--- | :--- | :--- | :--- |
| T-E102 | Expand feature instancing to exhaustive overlay coverage | high | T-L101 | 2026-04-30 |
| T-E103 | Add instanced 3D resource rendering for map resources | high | T-L101 | 2026-04-30 |
| T-E104 | Add antiquity site and shipwreck visual markers | normal | T-E103, T-L101 | 2026-04-30 |
| T-E105 | Render player-built improvements as tile meshes with suppression rules | high | T-L101, T-L103 | 2026-04-30 |
| T-E106 | Add camera-facing yield and resource billboard overlays | normal | T-L101 | 2026-04-30 |

### 🟡 Backlog

_8 pending items in `backlog/engine.md`. Run triage to promote to tasks._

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

Tasks with non-empty `depends_on` or `blocks` fields.

| ID | Domain | Title | Depends On | Blocks |
| :--- | :--- | :--- | :--- | :--- |
| T-L104 | Logic | Move improvement yield bonuses into a shared derived-yield pipeline | T-L101, T-L103 | — |
| T-L109 | Logic | Add natural wonder registry and tile override architecture | T-L108 | — |
| T-E102 | Engine | Expand feature instancing to exhaustive overlay coverage | T-L101 | — |
| T-E103 | Engine | Add instanced 3D resource rendering for map resources | T-L101 | T-E104 |
| T-E104 | Engine | Add antiquity site and shipwreck visual markers | T-E103, T-L101 | — |
| T-E105 | Engine | Render player-built improvements as tile meshes with suppression rules | T-L101, T-L103 | — |
| T-E106 | Engine | Add camera-facing yield and resource billboard overlays | T-L101 | — |

---

## ✅ Completed (All Domains)

Sorted by `completed_date` descending.

| ID | Task | Domain | Priority | Completed | ADR Impact |
| :--- | :--- | :--- | :--- | :--- | :--- |
| T-E115 | Painterly hill crown contours and procedural hill texturing | Engine | normal | 2026-05-14 | ADR-005, ADR-006, ADR-011 |
| T-E116 | Sharpen hill identity with contour-first surfacing and hill-aware clutter | Engine | high | 2026-05-14 | ADR-005, ADR-006, ADR-011 |
| T-E117 | Replace contour-first hills with gameplay-first hill motif and relief read | Engine | high | 2026-05-14 | ADR-005, ADR-006, ADR-011 |
| T-L110 | Archipelago and small-continents-with-islands map types | Logic | medium | 2026-05-14 | ADR-001 |
| T-L111 | Size-aware continent count formula and cross-type blend parity | Logic | medium | 2026-05-14 | ADR-001 |
| T-L112 | Sectional blend architecture with multi-zone and extended shape support | Logic | medium | 2026-05-14 | ADR-001 |
| T-L144 | Archipelago feature audit and acceptance matrix | Logic | high | 2026-05-14 | ADR-001 |
| T-L145 | Composition model review for flat zones versus nested blends | Logic | high | 2026-05-14 | ADR-001 |
| T-L146 | Shared landmass profile extraction | Logic | high | 2026-05-14 | ADR-001 |
| T-L147 | Canonical compositor unification | Logic | high | 2026-05-14 | ADR-001 |
| T-L148 | Archipelago retune and parity pass | Logic | high | 2026-05-14 | ADR-001 |
| T-P030 | Expose advanced worldgen controls for compositing, climate, tectonics, and lakes | Portal | normal | 2026-05-14 | ADR-003 |
| T-P031 | Composer UX alignment for canonical zone-backed worlds | Portal | medium | 2026-05-14 | ADR-001 |
| T-P032 | Harden /play engine bootstrap and add regression coverage | Portal | high | 2026-05-14 | ADR-003 |
| T-L140 | Add recipe-driven landmass compositing and quadrant blending | Logic | high | 2026-05-13 | ADR-001, ADR-005, ADR-007 |
| T-L141 | Add climate band control and rainforest tuning | Logic | high | 2026-05-13 | ADR-001, ADR-005, ADR-007 |
| T-L142 | Add dynamic tectonics and mountain falloff controls | Logic | high | 2026-05-13 | ADR-001, ADR-005, ADR-007 |
| T-L143 | Expand inland lake variety and basin shaping | Logic | normal | 2026-05-13 | ADR-001, ADR-005, ADR-007, ADR-008 |
| T-E110 | Visualize river flow, sources, and sink diagnostics in the sandbox | Engine | normal | 2026-05-12 | ADR-001, ADR-003, ADR-007 |
| T-E111 | Add a pass-stage replay scenario for worldgen debugging | Engine | normal | 2026-05-12 | ADR-003, ADR-005, ADR-006 |
| T-E112 | Introduce a preview-focused IPC contract for worldgen iteration | Engine | normal | 2026-05-12 | ADR-003 |
| T-E113 | Formalize overlay layer IDs for worldgen diagnostics | Engine | normal | 2026-05-12 | ADR-003, ADR-006 |
| T-E114 | Spike a faster buffer path for large worldgen previews | Engine | low | 2026-05-12 | ADR-005, ADR-006 |
| T-L115 | Tune river source selection and minimum path quality | Logic | high | 2026-05-12 | ADR-001, ADR-005, ADR-007, ADR-008 |
| T-L116 | Add deterministic inland lake basin seeding | Logic | high | 2026-05-12 | ADR-001, ADR-005, ADR-007, ADR-008 |
| T-L117 | Increase pangaea and continents uplift variety | Logic | high | 2026-05-12 | ADR-001, ADR-005, ADR-007 |
| T-L118 | Bias river sources using rainfall and upland drainage heuristics | Logic | high | 2026-05-12 | ADR-001, ADR-005, ADR-007, ADR-008 |
| T-L119 | Add no-loop routing, bend penalties, and stronger confluence shaping | Logic | high | 2026-05-12 | ADR-001, ADR-005, ADR-007, ADR-008 |
| T-L120 | Resolve sink lakes and floodplains from the completed hydrology graph | Logic | high | 2026-05-12 | ADR-001, ADR-005, ADR-007, ADR-008 |
| T-L121 | Extract worldgen public API out of initial.ts | Logic | high | 2026-05-12 | ADR-001, ADR-005, ADR-007 |
| T-L122 | Separate initial-state bootstrap from world synthesis | Logic | high | 2026-05-12 | ADR-001, ADR-005, ADR-007 |
| T-L123 | Formalize the functional worldgen pipeline | Logic | high | 2026-05-12 | ADR-001, ADR-005, ADR-007 |
| T-L124 | Introduce typed worldgen draft buffers | Logic | high | 2026-05-12 | ADR-005 |
| T-L125 | Lock deterministic PRNG substreams per worldgen pass | Logic | normal | 2026-05-12 | ADR-001 |
| T-L126 | Extract hydrology into dedicated worldgen modules | Logic | high | 2026-05-12 | ADR-001, ADR-005, ADR-007, ADR-008 |
| T-L127 | Split worldgen analysis from synthesis | Logic | normal | 2026-05-12 | ADR-001, ADR-005 |
| T-L128 | Add optional intermediate stage capture to worldgen | Logic | normal | 2026-05-12 | ADR-005 |
| T-L129 | Define a versioned WorldgenRecipe schema | Logic | high | 2026-05-12 | ADR-001, ADR-005 |
| T-L130 | Implement WorldgenRecipe validation and normalization | Logic | high | 2026-05-12 | ADR-001 |
| T-L131 | Compile normalized recipes into the internal pass list | Logic | normal | 2026-05-12 | ADR-001 |
| T-L132 | Expose a recipe-driven world snapshot entrypoint | Logic | normal | 2026-05-12 | ADR-001, ADR-005 |
| T-L133 | Support authored tile maps in the snapshot pipeline | Logic | normal | 2026-05-12 | ADR-001, ADR-005, ADR-007 |
| T-L134 | Add golden-seed regression fixtures for worldgen refactors | Logic | high | 2026-05-12 | ADR-001, ADR-005 |
| T-L135 | Add recipe-based worldgen regression coverage | Logic | normal | 2026-05-12 | ADR-001 |
| T-L136 | Benchmark worldgen across target map sizes | Logic | normal | 2026-05-12 | ADR-005 |
| T-P017 | Add a preset library for Mapgen Studio | Portal | high | 2026-05-12 | ADR-003 |
| T-P018 | Add explicit share-link UX for worldgen | Portal | high | 2026-05-12 | ADR-003 |
| T-P019 | Split Mapgen Studio controls into basic and expert modes | Portal | high | 2026-05-12 | ADR-003 |
| T-P020 | Add WorldgenRecipe import and export UI | Portal | normal | 2026-05-12 | ADR-003 |
| T-P021 | Add local saved generators to Mapgen Studio | Portal | normal | 2026-05-12 | ADR-003 |
| T-P022 | Add a worldgen comparison view | Portal | normal | 2026-05-12 | ADR-003 |
| T-P023 | Add intermediate stage inspection UI to Mapgen Studio | Portal | normal | 2026-05-12 | ADR-003 |
| T-P024 | Debounce expensive regeneration in expert mode | Portal | normal | 2026-05-12 | ADR-003, ADR-005 |
| T-P025 | Run a node-based worldgen editor spike | Portal | low | 2026-05-12 | ADR-003 |
| T-X009 | Reach directed river hydrology parity with Civ-style edge flow | Cross | high | 2026-05-12 | ADR-001, ADR-003, ADR-005, ADR-007, ADR-008 |
| T-X010 | Fix StandardizedCameraController + INPUT_KEY IPC end-to-end | Cross | high | 2026-05-11 | ADR-003, ADR-006, ADR-012 |
| T-X011 | Holographic debug layer overlays as per-tile RGBA blend in engine | Cross | normal | 2026-05-11 | ADR-003, ADR-005, ADR-006 |
| T-X008 | Replace tile-to-tile river carving with vertex-based river and lake worldgen | Cross | high | 2026-05-08 | ADR-001, ADR-003, ADR-005, ADR-007, ADR-008 |
| T-E108 | Add seamless east-west wrapped-world rendering | Engine | high | 2026-05-07 | ADR-003, ADR-006, ADR-007 |
| T-E109 | Add curved-horizon vertex deformation for wrapped worlds | Engine | high | 2026-05-07 | ADR-006, ADR-007 |
| T-L114 | Add wrapped-world hex math and seam-aware pathfinding | Logic | high | 2026-05-07 | ADR-001, ADR-007 |
| T-E035 | Expand the tile buffer to carry edge masks and resource IDs | Engine | high | 2026-05-06 | ADR-003, ADR-005, ADR-006, ADR-007 |
| T-E107 | Add generated-world debug overlays and sandbox scenarios | Engine | normal | 2026-05-06 | ADR-003, ADR-005, ADR-006, ADR-007 |
| T-L107 | Add shared hex-edge ownership for rivers and cliffs | Logic | high | 2026-05-06 | ADR-001, ADR-003, ADR-005, ADR-007, ADR-008 |
| T-L108 | Finish expansion-era feature taxonomy and legality rules | Logic | high | 2026-05-06 | ADR-001, ADR-005, ADR-007, ADR-008 |
| T-L110 | Build deterministic seed-based terrain generation foundation | Logic | high | 2026-05-06 | ADR-001, ADR-005, ADR-007 |
| T-L111 | Verify seeded world generation against the real package toolchain | Logic | high | 2026-05-06 | ADR-001, ADR-005, ADR-007 |
| T-L112 | Tune seeded world generation and expand regression coverage | Logic | high | 2026-05-06 | ADR-001, ADR-005, ADR-007 |
| T-L113 | Add biome-aware resource placement and formal spawn validation for generated maps | Logic | normal | 2026-05-06 | ADR-001, ADR-005, ADR-007 |
| T-X006 | Enforce Civ-style tile legality in the Biome Inspector sandbox | Cross | high | 2026-05-06 | ADR-001, ADR-005, ADR-006, ADR-008 |
| T-X007 | Expose map seed and map type across portal, logic, and engine boundaries | Cross | normal | 2026-05-06 | ADR-001, ADR-003, ADR-005, ADR-007 |
| T-E031 | Unit selection highlight | Engine | normal | 2026-05-05 | ADR-003, ADR-006, ADR-007 |
| T-E032 | Camera bounds clamping | Engine | normal | 2026-05-05 | ADR-007 |
| T-E033 | Smooth camera pan to selected unit | Engine | low | 2026-05-05 | ADR-003, ADR-007 |
| T-E034 | Terrain transition blending | Engine | low | 2026-05-05 | ADR-005, ADR-006 |
| T-L012 | Tech tree scaffold | Logic | high | 2026-05-04 | ADR-001, ADR-002 |
| T-L013 | Civic tree scaffold | Logic | high | 2026-05-04 | ADR-001, ADR-002 |
| T-L014 | Religion system stub | Logic | normal | 2026-05-04 | ADR-001 |
| T-L015 | Era progression tracker | Logic | normal | 2026-05-04 | ADR-001 |
| T-L016 | HexPath BFS utility | Logic | low | 2026-05-04 | ADR-001 |
| T-P012 | Game HUD overlay | Portal | high | 2026-05-04 | ADR-003, ADR-004 |
| T-P013 | City detail panel | Portal | normal | 2026-05-04 | ADR-004 |
| T-P014 | Unit action toolbar | Portal | normal | 2026-05-04 | ADR-003, ADR-004 |
| T-P016 | Game state inspector panel | Portal | normal | 2026-05-04 | — |
| T-E028 | Add a single-tile biome inspector scenario for terrain and feature tuning | Engine | high | 2026-04-30 | ADR-005, ADR-006, ADR-007 |
| T-E029 | Add animated water and shoreline treatment to the TSL terrain pipeline | Engine | high | 2026-04-30 | ADR-005, ADR-006 |
| T-E030 | Add procedural variation for plains, grassland, desert, and marsh terrain | Engine | normal | 2026-04-30 | ADR-005, ADR-006, ADR-007 |
| T-E100 | Architectural spike: hill elevation rendering strategy and elevation-data plumbing | Engine | high | 2026-04-30 | ADR-005, ADR-006, ADR-007, ADR-011 |
| T-E101 | Expand terrain surfacing to exhaustive biome splats and hill-aware normals | Engine | high | 2026-04-30 | ADR-005, ADR-006, ADR-007, ADR-011 |
| T-L101 | Expand shared terrain, feature, resource, and improvement taxonomy | Logic | high | 2026-04-30 | ADR-001, ADR-002, ADR-005, ADR-007 |
| T-L102 | Add builder harvest and clear actions for features and resources | Logic | high | 2026-04-30 | ADR-001, ADR-002 |
| T-L103 | Unify and harden improvement placement validation | Logic | high | 2026-04-30 | ADR-001, ADR-002 |
| T-L105 | Extend strategic resource accumulation to the full resource roster | Logic | high | 2026-04-30 | ADR-001, ADR-002 |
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
| Logic (`packages/logic`) | 1 |
| Portal (`apps/portal`) | 0 |
| Engine (`apps/engine`, `packages/math`) | 8 |
| **Total** | **9** |
