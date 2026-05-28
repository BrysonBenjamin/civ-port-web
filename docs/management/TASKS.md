# Task Management Summary
<!-- AUTO-GENERATED — do not edit by hand. Last regenerated: 2026-05-28 -->
<!-- Source: tasks/active/*.md · tasks/completed/*.md · backlog/*.md -->
<!-- If this file drifts, trust task frontmatter in /tasks/active and /tasks/completed. -->

Active Task IDs: **`T-L`** (Logic) · **`T-P`** (Portal) · **`T-E`** (Engine) · **`T-X`** (Cross-domain)
Historical Completed IDs: **`C-*`** (bootstrap / setup records only)

---

## Active Tracks Summary

| Domain | In-Progress | Pending | Blocked | Backlog |
| :----- | :---------- | :------ | :------ | :------ |
| **Logic** (`packages/logic`) | 1 | 1 | 2 | 0 |
| **Portal** (`apps/portal`) | 0 | 0 | 1 | 0 |
| **Engine** (`apps/engine`, `packages/math`) | 2 | 20 | 6 | 0 |
| **Cross** (shared / multi-domain) | 5 | 6 | 1 | 0 |
| **Total** | **8** | **27** | **10** | **0** |

---

## Logic Track — `packages/logic`

### 🟢 In-Progress

| ID | Title | Priority | Claimed By | Blocks | Updated |
| :--- | :--- | :--- | :--- | :--- | :--- |
| T-L149 | Split worldgen classification into independent relief and feature passes | high | civ-port-web@HEAD | T-E118, T-P033 | 2026-05-16 |

### 🟠 Pending

| ID | Title | Priority | Depends On | Updated |
| :--- | :--- | :--- | :--- | :--- |
| T-L151 | Promote worldgen passes to named contracts with metadata and dependencies | normal | — | 2026-05-16 |

### 🔴 Blocked

| ID | Title | Priority | Blocked By | Updated |
| :--- | :--- | :--- | :--- | :--- |
| T-L104 | Move improvement yield bonuses into a shared derived-yield pipeline | high | T-X012, T-L159 | 2026-04-30 |
| T-L109 | Add natural wonder registry and tile override architecture | high | T-L108 | 2026-05-05 |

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

---

## Engine Track — `apps/engine`, `packages/math`

### 🟢 In-Progress

| ID | Title | Priority | Claimed By | Blocks | Updated |
| :--- | :--- | :--- | :--- | :--- | :--- |
| T-E118 | Rework playground inspectors around relief, feature, and resource groupings | normal | civ-port-web@HEAD | — | 2026-05-20 |
| T-E142 | GLB asset management system for entities | high | claude/asset-management-glb-system-EbrDo | T-E104, T-E105 | 2026-05-25 |

### 🟠 Pending

| ID | Title | Priority | Updated |
| :--- | :--- | :--- | :--- |
| T-E121 | EPIC: Complete gameplay-ready terrain and overlay readability | high | 2026-05-19 |
| T-E123 | EPIC: Build the engine visual QA and fixture lab | normal | 2026-05-19 |
| T-E124 | EPIC: Architect a scalable visual-pack and content-rendering structure | high | 2026-05-19 |
| T-E125 | Build the pack-tier terrain readability audit matrix | high | 2026-05-19 |
| T-E126 | Improve water, shoreline, river, and cliff separation across supported packs | high | 2026-05-19 |
| T-E127 | Tighten fog, visibility, ownership, and border contrast rules | high | 2026-05-19 |
| T-E128 | Improve hover, selection, focus, and interaction cue readability | high | 2026-05-19 |
| T-E129 | Close the readability fixture loop and checklist coverage | normal | 2026-05-19 |
| T-E130 | Add bounded city-center and district-proxy cues for gameplay readability | high | 2026-05-19 |
| T-E131 | Build the mixed-content coverage gallery for coexistence review | normal | 2026-05-19 |
| T-E132 | Build the shared fixture matrix for terrain, relief, feature, resource, and improvement review | high | 2026-05-19 |
| T-E133 | Create the gameplay-complete review scenario library | high | 2026-05-19 |
| T-E134 | Add screenshot and comparison-capture harnesses for pack and regression review | normal | 2026-05-19 |
| T-E135 | Add performance-oriented visual review fixtures linked to /play budgets | normal | 2026-05-19 |
| T-E136 | Extract the visual-pack adapter and strategy seam | high | 2026-05-19 |
| T-E137 | Create shared content-family registries for pack-aware rendering | high | 2026-05-19 |
| T-E138 | Separate theme tokens and material policy from content-pass implementation | normal | 2026-05-19 |
| T-E139 | Define pack support semantics and override rules | high | 2026-05-19 |
| T-E140 | Document the visual-pack extension model and minimum integration steps | normal | 2026-05-19 |
| T-E141 | Add manifest-driven QA hooks for readability, coverage, and fixture review | normal | 2026-05-19 |

### 🔴 Blocked

| ID | Title | Priority | Blocked By | Updated |
| :--- | :--- | :--- | :--- | :--- |
| T-E102 | Expand feature instancing to exhaustive overlay coverage | high | T-X012 | 2026-04-30 |
| T-E103 | Add instanced 3D resource rendering for map resources | high | T-X012 | 2026-04-30 |
| T-E104 | Add antiquity site and shipwreck visual markers | normal | T-E103, T-X012 | 2026-04-30 |
| T-E105 | Render player-built improvements as tile meshes with suppression rules | high | T-X012 | 2026-04-30 |
| T-E106 | Add camera-facing yield and resource billboard overlays | normal | T-X012 | 2026-04-30 |
| T-E122 | EPIC: Achieve exhaustive world content rendering coverage | high | T-X012 | 2026-05-19 |

---

## Cross Track — Shared / Multi-Domain

### 🟢 In-Progress

| ID | Title | Priority | Claimed By | Updated |
| :--- | :--- | :--- | :--- | :--- |
| T-X012 | Split shared mapgen tile taxonomy into terrain, relief, feature, and resource lanes | high | civ-port-web@HEAD | 2026-05-16 |
| T-X014 | Improve /play efficiency with a steady-frame performance budget | high | codex/t-x012-play-efficiency | 2026-05-17 |
| T-X016 | Compare relief renderer alternatives under stress capture | high | codex/relief-visual-performance | 2026-05-18 |
| T-X017 | Develop low poly facets as the demo visual track | high | codex/relief-visual-performance | 2026-05-18 |
| T-X018 | Track single-tile graphic pack coverage | high | codex/relief-visual-performance | 2026-05-19 |

### 🟠 Pending

| ID | Title | Priority | Updated |
| :--- | :--- | :--- | :--- |
| T-X019 | EPIC: Harden the portal-engine scene contract for independent delivery | high | 2026-05-20 |
| T-X020 | Extract and harden the portal-side scene adapter layer | high | 2026-05-20 |
| T-X021 | Classify protocol lanes and synchronize source versus docs | normal | 2026-05-20 |
| T-X022 | Expand the lightweight scene delta path beyond overlay-only updates | high | 2026-05-20 |
| T-X023 | Harden engine-side message validation and fallback behavior | normal | 2026-05-20 |
| T-X024 | Normalize readiness and performance telemetry across sandbox and /play | normal | 2026-05-20 |

### 🔴 Blocked

| ID | Title | Priority | Blocked By | Updated |
| :--- | :--- | :--- | :--- | :--- |
| T-X013 | Extract mapgen runtime utilities out of @civ/math into a dedicated package | normal | T-L150, T-L151 | 2026-05-16 |

---

## Cross-Domain Dependencies

| ID | Domain | Title | Depends On | Blocks |
| :--- | :--- | :--- | :--- | :--- |
| T-X012 | Cross | Split shared mapgen tile taxonomy | — | T-L149, T-E118, T-E102, T-E103, T-E104, T-E105, T-E106, T-E122, T-L104 |
| T-L149 | Logic | Split worldgen classification into relief and feature passes | T-X012 | T-E118 |
| T-L104 | Logic | Move improvement yield bonuses into shared derived-yield pipeline | T-X012, T-L159 | — |
| T-L109 | Logic | Add natural wonder registry and tile override architecture | T-L108 | — |
| T-E102 | Engine | Expand feature instancing to exhaustive overlay coverage | T-X012 | T-E122 |
| T-E103 | Engine | Add instanced 3D resource rendering for map resources | T-X012 | T-E104 |
| T-E104 | Engine | Add antiquity site and shipwreck visual markers | T-E103, T-X012 | — |
| T-E105 | Engine | Render player-built improvements as tile meshes | T-X012, T-E142 | — |
| T-E106 | Engine | Add camera-facing yield and resource billboard overlays | T-X012 | — |
| T-E142 | Engine | GLB asset management system for entities | T-X012 | T-E104, T-E105 |
| T-X013 | Cross | Extract mapgen runtime utilities out of @civ/math | T-L150, T-L151 | — |

---

## ✅ Completed (Recent — last 30)

Sorted by `completed_date` descending. Full archive in `tasks/completed/`.

| ID | Task | Domain | Priority | Completed | ADR Impact |
| :--- | :--- | :--- | :--- | :--- | :--- |
| T-X015 | Recover production relief visuals with stress performance coverage | Cross | high | 2026-05-18 | ADR-003, ADR-005, ADR-006 |
| T-P033 | Reorganize Mapgen Studio and play inspectors around relief, features, and resources | Portal | normal | 2026-05-16 | ADR-003 |
| T-P032 | Harden /play engine bootstrap and add regression coverage | Portal | high | 2026-05-14 | ADR-003 |
| T-L160 | Add render-truth audit fixtures for protocol and engine consumers | Logic | normal | — | ADR-001, ADR-003, ADR-011, ADR-013, ADR-014 |
| T-X011 | Holographic debug layer overlay | Cross | normal | 2026-05-11 | ADR-003, ADR-005, ADR-006 |
| T-X010 | Standardized camera IPC fix (lazy-init + shadow map reduction) | Cross | high | 2026-05-11 | ADR-012 |
| T-X009 | Directed river hydrology parity | Cross | high | 2026-05-12 | ADR-001, ADR-007 |
| T-X008 | Procedural river and lake worldgen | Cross | high | 2026-05-12 | ADR-001, ADR-007 |
| T-X007 | Seed and map type integration | Cross | high | 2026-05-06 | ADR-001, ADR-003 |
| T-X006 | Logic-enforced biome inspector | Cross | high | 2026-05-06 | ADR-001, ADR-003 |
| T-X005 | Housing cap sandbox integration | Cross | normal | 2026-04-29 | ADR-001, ADR-003, ADR-005 |
| T-X004 | Normalize IPC contract | Cross | high | 2026-04-28 | ADR-003 |
| T-X003 | Create .env.example | Cross | high | 2026-04-27 | — |
| T-P031 | Composer UX alignment | Portal | normal | 2026-05-14 | ADR-003 |
| T-P030 | Advanced worldgen controls for compositing and climate | Portal | normal | 2026-05-14 | — |
| T-P025–P017 | Mapgen Studio authoring surface (preset, import/export, saved, stages, debounce, node spike) | Portal | various | 2026-05-12 | ADR-003 |
| T-P016 | Game state inspector panel | Portal | normal | 2026-05-04 | ADR-004 |
| T-P015 | Minimap component | Portal | low | 2026-05-03 | — |
| T-P014 | Unit action toolbar | Portal | normal | 2026-05-04 | ADR-003, ADR-004 |
| T-P013 | City detail panel | Portal | normal | 2026-05-04 | ADR-003, ADR-004 |
| T-P012 | Game HUD overlay | Portal | high | 2026-05-04 | ADR-003, ADR-004 |
| T-P002 | Replace hardcoded engine URL with env var | Portal | high | 2026-04-27 | ADR-003 |
| T-L159 | Legacy global modifier migration | Logic | normal | — | ADR-001, ADR-002 |
| T-L158 | Runtime content registry unification | Logic | normal | — | ADR-002 |
| T-L157 | Owning-flow gameplay event emission | Logic | normal | — | ADR-001 |
| T-L156 | Runtime event bus bootstrap | Logic | normal | — | ADR-001 |
| T-L155 | Game-state-owned generated ID counters | Logic | normal | — | ADR-001 |
| T-L154 | Logic renderable truth stabilization epic | Logic | high | — | ADR-001, ADR-003 |
| T-L153 | Tropical biome control split | Logic | normal | — | ADR-001 |
| T-L152 | Spawn analysis decoupling | Logic | normal | — | ADR-001 |

---

## Backlog Queue

> Source: `backlog/*.md`. Items are converted to tasks daily at 8:47am PDT.

| Domain | Pending Items |
| :----- | :------------ |
| Logic (`packages/logic`) | 0 |
| Portal (`apps/portal`) | 0 |
| Engine (`apps/engine`, `packages/math`) | 0 |
| **Total** | **0** |
