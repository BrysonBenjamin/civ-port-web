# Audit Log — Reasoning Traces

This file records micro-decisions, architectural choices, and the reasoning behind non-obvious implementation moves. Append only — never edit existing entries.

---

## Format

```
### [YYYY-MM-DD] Task/Change Title
**Decision:** What was decided.
**Reasoning:** Why (the non-obvious part).
**Debt introduced (if any):** D-NNN — description.
```

---

### [2026-04-27] Root CLAUDE.md — Initial Creation
**Decision:** Created `CLAUDE.md` at repo root covering monorepo layout, commands, architecture overview, naming conventions, and the two-process portal/engine split.
**Reasoning:** Scattered guidance across `README-AI.md` and `ARCHITECTURE.md` was inaccessible to AI assistants that read only `CLAUDE.md` by convention; consolidation into one file reduces context overhead.

---

### [2026-04-27] `packages/logic` Full Restructure — Functional Layout
**Decision:** Moved all files from domain folders (`combat/`, `economy/`, `movement/`, `core/`, `helpers/`) to a functional layout (`actions/handlers/`, `systems/`, `state/`, `utils/`).
**Reasoning:** ADR-002 mandates the ActionRegistry pattern and a file layout that separates command handlers from systems. The old layout grouped by game concept (combat, economy) rather than by role (action vs. system), making the pipeline hard to follow and action additions error-prone.
**Debt introduced:** D-001 (initial.ts stub), D-002 (modifiers scaffold).

---

### [2026-04-27] Import Depth Fix — `actions/registry.ts`, `systems/pipeline.ts`, `systems/healingSystem.ts`
**Decision:** Changed `from "../../types"` to `from "../types"` in files one level deep under `src/`.
**Reasoning:** Files at `src/actions/` and `src/systems/` are one directory level below `src/`, so `../types` resolves to `src/types.ts`. The initial write used two levels (`../../types`), which would resolve to `packages/logic/types.ts` (nonexistent). Caught by `tsc --noEmit`.

---

### [2026-04-27] `constants/index.ts` — Partial Extraction Only
**Decision:** Created the constants file with key balance values but did not yet update all action/system files to import from it.
**Reasoning:** Full constant extraction (updating every inline literal in 8+ files) risked merge conflicts and scope creep in a docs-focused session. The constants file establishes the canonical source; individual import migrations are tracked as D-006 and D-007 and queued as T-005.

---

### [2026-04-27] `/docs/management/` Governance System — Initialization
**Decision:** Created `CLAUDE.md` (agent constitution), `MANIFEST.md` (project state + debt), `TASKS.md` (action ledger), and `AUDIT_LOG.md` (this file) under `/docs/management/`.
**Reasoning:** Project had no centralized place for technical debt tracking, task priority, or micro-decision history. ADR files capture architectural decisions but not evolving project state or short-cycle task management. Pre-populated from a codebase scan to ensure immediate accuracy rather than starting from a blank template.

---

### [2026-04-27] Sprints 1.1–1.3 — Test Harness + Three Combat Mechanics (T-L001)
**Decision:** Added Vitest to `packages/logic`, wrote 45 tests across placeDistrict (11), adjacency yield solver (19), and layered unit stacking (15).
**Reasoning:** D-008 (zero tests) was the highest-priority critical gap — a pure deterministic state machine with no tests cannot be safely extended or refactored. Three sprints delivered the mechanics that most needed validation: spatial placement invariants, mathematical yield aggregation, and the triple-state invariant for unit position.
**ADR Impact:** Sprint 1.1 implements **ADR-008** (geospatial validation pattern — runtime neighbour iteration over cached index). Sprint 1.2 implements **ADR-009** (adjacency yield JIT resolution via pure `resolveDistrictYield` solver). Sprint 1.3 implements **ADR-010** (layered unit stacking with `unitSlots: Record<HexId, UnitSlots>` in GameState).

---

### [2026-04-27] T-002 — Replace Hardcoded Engine URL
**Decision:** Changed `href="http://localhost:5173"` in `apps/portal/src/app/page.tsx` to `href={process.env.NEXT_PUBLIC_ENGINE_URL ?? "http://localhost:5173"}`.
**Reasoning:** Hardcoded localhost URL made every non-local deployment silently broken. Using `NEXT_PUBLIC_ENGINE_URL` with a local fallback is the minimal change that unblocks deployment without requiring any config in development.

---

### [2026-04-27] T-003 — Create `.env.example`
**Decision:** Created `.env.example` at repo root documenting `OPENAI_API_KEY` and `NEXT_PUBLIC_ENGINE_URL` with inline comments explaining where each is consumed.
**Reasoning:** New developers and CI environments need a machine-readable list of required env vars. `.env.example` is the conventional location; it can be safely committed because it contains no secrets.

---

### [2026-04-28] T-E007 — ADR-005 Buffer Expansion
**Decision:** Expanded `generateMapBuffer()` to the 6-float ADR-005 layout and updated `TileGrid.tsx` to consume the new stride through paired `vec3` chunks; reconciled stale engine docs that still referenced `HeightmapCompute.ts`.
**Reasoning:** The live checkout no longer contained the compute module named in the original task notes, so the safe coordinated change was the active producer/consumer pair plus the contract docs. Packing each tile as two `vec3` chunks preserves current visuals while unblocking dedicated `elevation`, `featureType`, and `visibility` slots for downstream GPU work.
**Debt introduced (if any):** None.

### [2026-04-28] T-X004 — Portal/Engine IPC Contract Normalization
**Decision:** Expanded `@civ/protocol` to capture the engine's live click and hover payloads, then aligned `InputManager` and the IPC docs to the shared `type`-based contract.
**Reasoning:** The upcoming Sandbox emulator needed one authoritative message surface; codifying the engine's real payloads in the shared package was safer than letting local ad hoc shapes spread further.
**Debt introduced (if any):** None.

### [2026-04-28] T-E008 — Engine Environment Router
**Decision:** Added a top-level environment resolver in `main.tsx` that routes between `production`, `sandbox`, and `studio`, with `sandbox` as the fallback for missing or unknown `?env=` values.
**Reasoning:** Preserving the current direct-launch engine experience while separating development and production code paths required the fallback to stay usable without a portal-side URL change.
**Debt introduced (if any):** None.

### [2026-04-28] T-E009 — Shared WebGPU Renderer Bootstrap
**Decision:** Moved tone mapping, exposure, and color-space setup into a shared renderer bootstrap utility consumed by the shared `EngineViewport`.
**Reasoning:** Once the engine could boot in multiple environments, centralizing renderer configuration was the safest way to keep visual tuning consistent across all roots.
**Debt introduced (if any):** None.

### [2026-04-28] T-E010 — Studio Root Baseline
**Decision:** Implemented `StudioRoot.tsx` as a deterministic 3x3 `TileGrid` fixture that reuses the normal buffer-generation and material path instead of a bespoke demo mesh.
**Reasoning:** Using the same tile-buffer path as the real renderer makes Studio a trustworthy place to tune terrain and future fog-of-war shaders without fighting a separate throwaway setup.
**Debt introduced (if any):** None.

### [2026-04-28] T-E011 — Studio Leva Controls
**Decision:** Added a Studio-only Leva panel for splat thresholds and lazy-loaded environment roots so production does not eagerly load the control dependency.
**Reasoning:** The cleanest way to keep Leva out of the production runtime path was to move environment selection to lazy chunks and keep the tuning UI anchored at `StudioRoot.tsx`.
**Debt introduced (if any):** None.

### [2026-04-28] T-E012 — Studio Debug View Modes
**Decision:** Routed `normalWorld` and `positionWorld` debug views through the existing `TileGrid` material path instead of creating separate debug materials.
**Reasoning:** Reusing the active terrain material stack keeps Studio inspection honest; shader math is verified in the same node graph that Sandbox and Production use.
**Debt introduced (if any):** None.

### [2026-04-28] T-E013 — Sandbox IPC Emulator
**Decision:** Implemented the Sandbox environment as a first-class root with a sidebar that dispatches normalized portal-to-engine messages through `window.postMessage` and records outbound engine events in a shared log format.
**Reasoning:** Exercising the same message bus and shared protocol as production is safer than driving the renderer with ad hoc local-only controls, because it exposes contract drift at the integration boundary instead of hiding it behind direct state setters.
**Debt introduced (if any):** None.

### [2026-04-28] T-E014 — Sandbox Scenario Registry
**Decision:** Modeled Sandbox fixtures as deterministic full-scene builders (`width`, `height`, `mapData`, `units`) instead of storing precomputed buffers only.
**Reasoning:** Terrain color, visibility, clutter placement, and unit rendering all depend on scene-level inputs; keeping scenarios above the buffer layer ensures Sandbox uses the same setup path as the real engine.
**Debt introduced (if any):** None.

### [2026-04-28] T-E015 — Sandbox Performance Overlay
**Decision:** Mounted the stats overlay only through the Sandbox root and exposed it as a UI toggle rather than wiring performance tooling into the shared production shell.
**Reasoning:** Injecting profiling at the environment boundary keeps the production path lean while still making frame-time checks easy on the large terrain and clutter fixtures that matter today.
**Debt introduced (if any):** None.

### [2026-04-28] T-E016 — Production Path Sanitization
**Decision:** Switched shared viewport debug features to an explicit opt-in model and only installed the in-browser error overlay for non-production environments.
**Reasoning:** The environment split was not complete until Production stopped inheriting Sandbox and Studio ergonomics by default; making debug surfaces opt-in was the safest way to keep one shared viewport without leaking tooling into the shipped iframe path.
**Debt introduced (if any):** None.

### [2026-04-28] T-E017 — Production INIT_MAP Gate
**Decision:** Kept the production engine on a dedicated loading screen until `INIT_MAP` passes both contract-shape validation and a real `generateMapBuffer()` dry run.
**Reasoning:** Shape checks alone were not enough to prove the renderer could actually boot the scene, so validating against the normal buffer-derivation path closes the gap between “message looks right” and “engine can really mount it.”
**Debt introduced (if any):** None.

### [2026-04-28] T-E018 — GLB Feature Asset Integration
**Decision:** Replaced the placeholder tree clutter path with instanced GLB-backed woods, rainforest, and mountain feature rendering, normalized each asset to hex scale, and pushed feature color treatment into the terrain palette layer.
**Reasoning:** ADR-005 already exposed feature metadata in the tile buffer, so the missing piece was an engine-side rendering path that could consume wildly different source GLB scales without abandoning the display-only engine boundary or introducing custom GLSL outside ADR-006.
**Debt introduced (if any):** None.

### [2026-04-30] T-L101 — Shared Terrain / Resource / Improvement Taxonomy
**Decision:** Promoted terrain, feature, resource, and improvement taxonomy into `@civ/types`, standardized `Tile.improvement` on the rich shared object shape, and added optional `tile.resource` plus shared helpers like `isWaterTerrain()`.
**Reasoning:** Follow-on harvest, placement, resource, and renderer tasks were all blocked by the thin shared tile contract diverging from the richer logic-local tile shape; moving the taxonomy to the shared package gives logic, protocol, math, portal, and engine one compile-time source of truth without breaking the display-only engine boundary.
**Debt introduced (if any):** None.

### [2026-04-30] T-L103 — Shared Improvement Placement Validator
**Decision:** Centralized improvement geography checks in `utils/improvementValidation.ts` and routed both `BUILD_IMPROVEMENT` and `IMPROVE_TILE` through the same validator.
**Reasoning:** The old action-specific validation let the improvement taxonomy expand faster than the placement rules, which would have produced inconsistent gameplay semantics between the builder path and the direct improvement path; one shared validator keeps the rules explicit, testable, and synchronized.
**Debt introduced (if any):** None.

### [2026-04-30] T-L102 — Harvest Actions Routed Through Real Economy State
**Decision:** Implemented dedicated `HARVEST_FEATURE` and `HARVEST_RESOURCE` actions that consume builder charges, clear tile state immutably, and award deterministic burst yields to the owning player's treasury.
**Reasoning:** The original task brief assumed a city stockpile model that does not exist in this codebase; routing harvest rewards through the real player treasury keeps the mechanic shippable now, preserves ADR-001 purity rules, and avoids inventing a phantom economy layer that later tasks would need to unwind.
**Debt introduced (if any):** None.

### [2026-04-30] T-L105 — Strategic Extraction Bound to Tile Resource State
**Decision:** Reworked `runResourceSystem()` so strategic generation depends on both the tile's shared `resource` value and a compatible built improvement, with per-resource extraction rates for the wider strategic roster.
**Reasoning:** The previous logic treated improvement type alone as a proxy for extraction, which could not scale to shared resource taxonomy, sea oil, or future strategic additions without special-case drift. Binding extraction to explicit tile resource state keeps the system honest and lets new strategic resources plug into one table-driven path.
**Debt introduced (if any):** None.
