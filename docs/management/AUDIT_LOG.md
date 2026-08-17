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

### [2026-05-18] T-E119 — City Border Visual Sandbox
**Decision:** Implemented the city border treatment as an engine-only overlay plus a dedicated sandbox fixture, and taught the shared non-standardized orbit camera path to reapply scenario presets on sandbox swaps.
**Reasoning:** Keeping the overlay sourced from explicit `territoryHexIds` preserves a bounded visual-look-dev feature with no portal IPC or gameplay ownership coupling, while the camera reset closes a shared sandbox usability gap that otherwise left small fixtures stuck with the previous scenario's framing.
**Debt introduced (if any):** None.

### [2026-05-18] T-E120 — Distinguish City Borders From Terrain Edges
**Decision:** Kept city borders on the canonical strip system but inset them inside the tile, and reduced cliff emissive treatment instead of rewriting the terrain-edge renderer.
**Reasoning:** A spatial ownership-vs-terrain split is lower risk than inventing a second border primitive, and toning cliffs down preserves river/cliff semantics while making the political border read as a separate layer.
**Debt introduced (if any):** None.

### [2026-04-28] T-E017 — Production INIT_MAP Gate
**Decision:** Kept the production engine on a dedicated loading screen until `INIT_MAP` passes both contract-shape validation and a real `generateMapBuffer()` dry run.
**Reasoning:** Shape checks alone were not enough to prove the renderer could actually boot the scene, so validating against the normal buffer-derivation path closes the gap between “message looks right” and “engine can really mount it.”
**Debt introduced (if any):** None.

### [2026-04-28] T-E018 — GLB Feature Asset Integration
**Decision:** Replaced the placeholder tree clutter path with instanced GLB-backed woods, rainforest, and mountain feature rendering, normalized each asset to hex scale, and pushed feature color treatment into the terrain palette layer.
**Reasoning:** ADR-005 already exposed feature metadata in the tile buffer, so the missing piece was an engine-side rendering path that could consume wildly different source GLB scales without abandoning the display-only engine boundary or introducing custom GLSL outside ADR-006.
**Debt introduced (if any):** None.

### [2026-04-29] T-E019 — Unit Instanced Rendering
**Decision:** Replaced per-unit mesh rendering in `UnitManager.tsx` with bucketed `instancedMesh` rendering driven by manager-owned matrix interpolation.
**Reasoning:** Grouping by `type_id` preserves the engine's TSL material path while moving movement updates onto GPU instance matrices, which cuts draw-call overhead without violating ADR-006 or ADR-007.
**Debt introduced (if any):** None.

### [2026-04-29] T-E020 — Fog of War Shader Layer
**Decision:** Wired `TileGrid.tsx` to read the tail `vec3` buffer chunk and apply fog-of-war darkening/desaturation inside the existing TSL color pipeline.
**Reasoning:** Consuming visibility directly from the ADR-005 tile buffer keeps fog-of-war on the real terrain material path and stays within ADR-006's TSL-only renderer constraint instead of introducing a parallel shader stack.
**Debt introduced (if any):** None.

### [2026-04-29] T-L011 — City Growth Cap System
**Decision:** Added `housing` to `City`, seeded new cities with starting housing, and short-circuited `runGrowthSystem` when `population >= housing`.
**Reasoning:** Enforcing the cap in the existing end-turn system keeps growth deterministic and immutable under ADR-001 while making city founding the single place that seeds the new data field.
**Debt introduced (if any):** None.

### [2026-04-29] T-E021 — Component Sandbox Scenario Registry
**Decision:** Replaced the legacy Sandbox scene-builder registry with a component registry plus a sandbox-only scenario context and helper layer.
**Reasoning:** Adapting the scenario-wrapper pattern to the existing `EngineViewport` shell preserves ADR-003's environment split and ADR-007's shared scene setup without forcing a renderer rewrite just to host isolated sandboxes.
**Debt introduced (if any):** None.

### [2026-04-29] T-E022 — Leva Sandbox Scenario Menu
**Decision:** Rebuilt `SandboxRoot.tsx` around a Leva-driven scenario selector, a shared event-log overlay, and a unified local message-dispatch path.
**Reasoning:** Moving scenario switching and observability to a small environment shell keeps sandbox tooling outside production while staying within ADR-003's IPC boundary and ADR-006's shared renderer model.
**Debt introduced (if any):** None.

### [2026-04-29] T-E023 — FogOfWarScenario Wrapper
**Decision:** Added a dedicated fog-of-war sandbox wrapper with scenario-local visibility controls that feed the live terrain material stack.
**Reasoning:** Exercising all three ADR-005 visibility bands through the existing TSL terrain pipeline is the safest way to validate shader behavior while remaining inside ADR-006's no-GLSL constraint.
**Debt introduced (if any):** None.

### [2026-04-29] T-E024 — UnitStressScenario Wrapper
**Decision:** Added a dedicated unit stress wrapper that drives deterministic high-count movement through repeated scene snapshots rather than adding sandbox-only switches to `UnitManager`.
**Reasoning:** Keeping motion updates on the same axial snapshot path used elsewhere respects ADR-007's coordinate rules and validates the ADR-006 instanced-rendering path without leaking test-only props into reusable engine components.
**Debt introduced (if any):** None.

### [2026-04-29] T-X005 — HousingCapScenario Integration
**Decision:** Implemented the housing-cap sandbox by projecting deterministic `@civ/logic` state into `EngineSceneData` and replaying it through the existing shared snapshot flow.
**Reasoning:** Reusing the current IPC-shaped snapshot boundary preserves ADR-003's display-only engine contract while still letting ADR-001 growth logic and ADR-005 visibility metadata meet in one focused integration sandbox.
**Debt introduced (if any):** None.

### [2026-04-29] T-E025 — Cartographic Parchment Asset Pipeline
**Decision:** Generated seamless parchment and cloud-mask textures locally, added them to the shared asset manifest, and created a reusable repeat-wrapped texture loader seam under `visuals/factory`.
**Reasoning:** Feeding cartographic textures through a shared loader keeps ADR-006's material work grounded in real engine assets while aligning the unexplored-map treatment with ADR-005's existing tile-buffer visibility contract.
**Debt introduced (if any):** None.

### [2026-04-29] T-E026 — Parchment Visibility Shader
**Decision:** Replaced unexplored-tile darkening with a world-space parchment projection, moved fogged tiles to a sepia stale-intel treatment, and adapted clutter rendering so feature meshes respect the same visibility states.
**Reasoning:** Treating `visibility = 0/1/2` as materially different render states makes ADR-005's numeric visibility bands legible in the live engine while staying inside ADR-006's TSL-only renderer model and ADR-007's shared world-space projection rules.
**Debt introduced (if any):** None.

### [2026-04-29] T-E027 — Procedural Ink Border Transition
**Decision:** Replaced the hardest parchment/fog cut lines with a world-space `smoothstep` blend displaced by the shared cloud-mask texture.
**Reasoning:** A noisy reveal edge communicates cartographic discovery more convincingly than tile-clean boundaries and can be layered on the existing ADR-005 visibility states without introducing a separate shader path outside ADR-006.
**Debt introduced (if any):** None.

### [2026-04-30] T-E028 — Single Tile Biome Inspector
**Decision:** Added a dedicated `BiomeInspectorScenario` and extended the sandbox-only scenario context with a small viewport-preset seam so a scenario can request its own close camera framing.
**Reasoning:** The existing sandbox contract only streamed `EngineSceneData`, which was enough for content but not for camera ownership. A tiny sandbox-only viewport preset preserves ADR-003's production boundary and ADR-006's shared renderer shell while giving technical artists a real single-tile inspection loop.
**Debt introduced (if any):** None.

### [2026-04-30] T-E029 — Animated Water Pipeline
**Decision:** Implemented ocean animation directly in `TileGrid.tsx` with TSL `time` plus MaterialX noise helpers, and split visible-water shading from the fog reference branch so fogged water stays visually static.
**Reasoning:** This checkout's `three@0.184.0` exposes `time` and `mx_*` noise nodes but not `timerLocal`, so using the shipped time node was the safest standards-compliant way to stay inside ADR-006 while still honoring the “freeze stale intel” requirement for fogged water.
**Debt introduced (if any):** None.

### [2026-04-30] T-E030 — Procedural Land Biome Variation
**Decision:** Layered plains, grassland, desert, and marsh variation into a shared world-space terrain-color resolver that sits above both the splat path and the palette fallback path.
**Reasoning:** Applying biome variation after the base source color is resolved lets one TSL graph serve both textured and fallback terrain without reintroducing per-path visual drift, while world-space sampling keeps the breakup continuous across ADR-007's hex layout.
**Debt introduced (if any):** None.

### [2026-05-04] T-L012 / T-L013 — Progression Task Cleanup
**Decision:** Closed the tech-tree and civic-tree scaffold tasks as already satisfied by the existing progression stack (`progressionTypes`, `SET_RESEARCH`, `runProgressionSystem`, and `tests/progression.test.ts`).
**Reasoning:** ADR-001 and ADR-002 are already honored by the newer player-scoped progression model, so re-adding the older one-off task API would create duplicate mechanics instead of advancing the deterministic command system.
**Debt introduced (if any):** None.

### [2026-05-04] T-P012 — Portal HUD and Play Shell
**Decision:** Added a `/play` portal shell that embeds the production engine iframe, mirrors `useGameStore` state into the engine over `INIT_MAP`, and overlays a HUD that reads exclusively from the Zustand logic bridge.
**Reasoning:** ADR-003 and ADR-004 both point toward a thin portal shell over the store boundary, so syncing the iframe through IPC while keeping all UI state derived from `useGameStore` delivers the HUD without leaking logic directly into portal components.
**Debt introduced (if any):** None.

### [2026-05-04] T-P013 / T-P014 / T-P016 — Play Surface Follow-up
**Decision:** Added store-backed hex selection and command validation, then layered a city detail drawer, contextual unit-action toolbar, and a dev-only `?debug` state inspector onto `/play`.
**Reasoning:** Keeping selection and command validation inside `useGameStore` preserves ADR-004's single portal-side logic bridge, while the toolbar and city panel stay aligned with ADR-003 by dispatching through the store instead of reaching into engine state directly.
**Debt introduced (if any):** None.

### [2026-05-04] T-L014 / T-L015 / T-L016 — Logic Scaffold Sweep
**Decision:** Added `Religion` and `GameState.religions`, promoted `GameState.era` to a first-class field synced from science progression, and introduced the shared `hexPath()` helper with focused tests.
**Reasoning:** Grouping the new type-layer scaffolds with the path utility kept the logic package internally consistent: future systems now have canonical state seams for religion and era gating, while movement/path consumers can share one deterministic hex utility instead of ad hoc traversal code.

### [2026-05-06] T-L110 — Seeded Terrain Generation Foundation
**Decision:** Replaced the placeholder modulo-based map generator with a seeded worldgen pipeline that combines shared noise sampling, landmass shaping, climate, relief, and downhill river carving while keeping the default initialization surface deterministic.
**Reasoning:** ADR-001 and ADR-007 require deterministic replayable world state, and the earlier placeholder generator was too rigid to support credible terrain, biome, and river behavior. Building the seed-based foundation in shared math plus logic now creates one extensible source for future tuning, debug tooling, and player-facing map settings.
**Debt introduced (if any):** None.

### [2026-05-06] T-L107 / T-L108 / T-E035 / T-X006 — Edge, Feature, Buffer, and Inspector Closeout
**Decision:** Closed the shared edge-ownership, expansion feature legality, widened buffer, and logic-enforced biome inspector tasks as completed work and normalized their task records into `/tasks/completed`.
**Reasoning:** The codebase already carries the shared `edges` contract, 8-float tile buffer, public terrain validator, and biome-inspector rollback flow. Leaving those tasks open would misrepresent the real dependency graph and obscure the truly unfinished worldgen follow-up work.
**Debt introduced (if any):** None.

### [2026-05-06] T-L111 — Worldgen Toolchain Verification
**Decision:** Restored the worktree dependencies and ran the real `@civ/math` and `@civ/logic` toolchain checks before treating the seeded worldgen foundation as verified.
**Reasoning:** The earlier smoke checks were useful but not enough to close the verification task. Running the actual `pnpm` typecheck and Vitest suite turns the new generator from “plausibly correct” into “checked against the package surfaces that downstream work depends on.”
**Debt introduced (if any):** None.

### [2026-05-06] T-X007 — Worldgen Settings Plumbing
**Decision:** Promoted worldgen settings into a shared cross-boundary contract by adding typed `seed` / `mapType` settings to logic initialization, the portal store, play-page URL parsing, and optional `INIT_MAP` metadata.
**Reasoning:** Seeded generation only becomes truly reusable once callers can choose settings without editing logic internals. Pushing the setting seam through the portal and IPC layer now keeps ADR-001 determinism aligned with ADR-003's integration boundary instead of treating worldgen as hidden implementation detail.
**Debt introduced (if any):** None.
### [2026-05-06] T-L112 / T-L113 / T-E107 — Worldgen Finish Pass
**Decision:** Finished the remaining worldgen work by turning the generator into an inspectable `generateWorldSnapshot()` pipeline, adding biome-aware resource placement plus scored spawn selection, and wiring a dedicated engine-side seed playground with layer views and tile inspection.
**Reasoning:** The seeded foundation was usable but still awkward to tune because balancing, validation, and visual inspection all lived in different places. Consolidating snapshot/debug output in logic let the tests, portal, and engine sandbox all speak the same worldgen language, while replacing spawn patches and minimalist resource heuristics closed the biggest “fake data” gaps left after the first seed-generation pass.
**Debt introduced (if any):** None.
### [2026-05-05] T-E031/T-E032/T-E033/T-E034 — Engine Selection, Camera, and Terrain Polish
**Decision:** Added engine-side selected-unit highlighting, world-bounds camera clamping, eased `FOCUS_UNIT` camera pans, and half-weight neighbor blending inside the existing tile-buffer TSL graph.
**Reasoning:** Keeping all four behaviors on top of the current IPC snapshot flow and 6-float tile buffer preserves ADR-003's display-only engine split, ADR-005's stable buffer contract, ADR-006's TSL-only material path, and ADR-007's shared axial world-space math without introducing a second camera or shader pipeline.
**Debt introduced (if any):** None.

### [2026-05-07] T-L114 / T-E108 / T-E109 — Wrapped World Logic, Rendering, and Controls
**Decision:** Added a shared `isWrapped` worldgen flag, made logic and worldgen helpers seam-aware, rendered wrapped world bands in the engine, and kept curved-horizon controls engine-local through sandbox scene metadata instead of protocol state.
**Reasoning:** East-west wrapping had to become a single cross-layer rule to avoid mismatches between gameplay adjacency and renderer continuity, but curvature is a presentation concern only; splitting those concerns keeps ADR-001 deterministic logic and ADR-003's display-only engine boundary intact while still enabling the Civ-style horizon effect under ADR-006 and ADR-007.
**Debt introduced (if any):** None.

### [2026-05-11] T-X010 — StandardizedCameraController Lazy-Init Fix
**Decision:** Fixed `useFrame` scalar initialization to seed from `fallbackCameraTarget` (the actual map-center coordinates) instead of `controls.target` (always `[0,0,0]` at OrbitControls mount time). The lazy-init block also now immediately repositions the camera via `controls.target.set` + `camera.position.set` + `controls.update` so the view is correct on the very next frame, not just the scalars.
**Reasoning:** The init `useEffect` races R3F's RAF loop; `controlsRef.current` can be null when the effect fires, leaving scalars permanently null and `useFrame` skipping every frame. Moving initialization into `useFrame` itself (guarded by `!actualScalars`) makes it self-healing regardless of scheduling order — ADR-012 documents this as the canonical robustness pattern. The `controls.target` seed bug was a separate correctness issue independent of the timing race.
**Debt introduced (if any):** None.

### [2026-05-11] T-X010 — Shadow Map Reduction (2048 → 1024)
**Decision:** Reduced directional light shadow map from `2048×2048` to `1024×1024`.
**Reasoning:** At 2048, the shadow pass rendered the 2304-tile `instancedMesh` in a separate depth pass each frame, contributing ~60ms RAF violations. For a near-top-down strategy view with a distant sun angle, 1024 retains visually adequate shadow quality while cutting shadow-pass cost by 4×. A further improvement would be disabling shadows entirely — tracked in backlog.
**Debt introduced (if any):** None.

### [2026-05-11] T-X011 — Holographic Debug Layer Overlay
**Decision:** Replaced per-layer tile-type swapping with a `Float32Array(count * 4)` overlay buffer sent as `InitMapEvent.overlayColors`, read by a second `StorageInstancedBufferAttribute` in `TileGrid`, and blended in TSL using `mix(terrainColor, overlayRgb, overlayAlpha × topSurfaceBlend)`.
**Reasoning:** The tile-swap approach destroyed terrain readability during layer inspection and required layer-aware terrain-model knowledge in the portal. The overlay composites over real geometry, keeping terrain legible, and is trivially extensible to future layers (rivers, yields, fog) by adding new entries to `computeLayerOverlayColors`. The `topSurfaceBlend` mask (smoothstep on world-space normal Y) ensures cliff sides stay clean — this was already computed in the TSL graph at zero additional cost. See D-010 for known remaining debts (sync compute, shader recompile, IPC clone).
**Debt introduced (if any):** D-010 — overlay compute, shader recompile, and IPC clone costs scale poorly for large maps.

### [2026-05-12] T-L134 / T-L136 / T-P018 / T-P022 — Worldgen Regression, Benchmarks, Sharing, and Comparison
**Decision:** Added snapshot-backed golden worldgen fixtures, a repeatable benchmark harness for the target map sizes, a canonical share-link flow in `/play`, and a side-by-side worldgen comparison view with summary and resource deltas.
**Reasoning:** The worldgen stream now has the three support surfaces it needed to stay refactor-safe and user-friendly: deterministic fixtures for regression detection, timing rows for performance baselining, and explicit portal affordances for sharing and comparing generator configurations without manual note-taking.
**Debt introduced (if any):** None.

### [2026-05-12] T-L115 / T-L116 / T-L117 / T-L118 / T-L119 / T-L120 / T-X009 / T-E110 — Directed River Hydrology Surface
**Decision:** Added explicit river-path segments and flow progress metadata to the worldgen snapshot, tightened floodplain placement to the finished hydrology graph, and exposed the richer river diagnostics in both the portal play page and the engine sandbox overlay.
**Reasoning:** The generator already had most of the hydrology behavior in place; the missing piece was a shared directed-flow contract that balancing tools could inspect. Modeling the paths directly lets us keep the logic deterministic while making the portal and sandbox views read the same river graph instead of inferring direction from river edges alone.
**Debt introduced (if any):** None.

### [2026-05-12] T-L121 / T-L122 / T-L123 / T-L127 — Worldgen Surface, Bootstrap, Pipeline, and Analysis Split
**Decision:** Split the worldgen contract into dedicated `packages/logic/src/worldgen/` modules, moved starting-state construction into `packages/logic/src/state/bootstrap.ts`, added a named synthesis pipeline for terrain generation, and separated summary/debug/spawn analysis from map synthesis.
**Reasoning:** The old `initial.ts` file was still acting as the public API, bootstrapper, and reporting layer at once. Breaking those roles apart keeps the stable `@civ/logic` barrel intact, lets `generateHexMap()` skip analysis work when callers only need the map, and preserves deterministic snapshot output while giving future recipe work a cleaner seam to extend.
**Debt introduced (if any):** None.

### [2026-05-12] T-L124 / T-L125 / T-L126 / T-L128 / T-L133 — Internal Worldgen Runtime Hardening
**Decision:** Added typed row-major draft buffers for hot worldgen fields, formalized deterministic pass substreams, extracted hydrology into `packages/logic/src/worldgen/hydrology.ts`, added optional stage capture for landmass/climate/hydrology/assembly snapshots, and introduced an authored-map snapshot entrypoint that reuses the downstream analysis stack.
**Reasoning:** These changes harden the internal runtime without changing the default public snapshot contract. Typed scratch buffers and explicit substreams make the generation pipeline easier to reason about and safer to expand, hydrology now has a dedicated module boundary, stage capture gives tooling a stable inspection surface, and authored maps can now flow through the same debug/summary/spawn tooling as generated maps.
**Debt introduced (if any):** Snapshot fixtures were updated for the float32-backed draft path, but the generated output remains deterministic and covered by regression tests.

### [2026-05-12] T-L129 / T-L130 / T-L131 / T-L132 / T-L135 — Worldgen Recipe Schema, Compiler, and Regression Surface
**Decision:** Added a versioned canonical `WorldgenRecipe` schema to the shared types package, implemented deterministic normalization and compilation for recipe payloads, exposed a recipe-driven snapshot entrypoint that reuses the existing generation engine, and added regression coverage for built-in-equivalent, custom capture, and malformed recipes.
**Reasoning:** The portal and logic layers needed a stable contract above the settings-based generator before preset libraries, import/export, and saved generators can land. Keeping the recipe layer canonical and JSON-safe lets the UI and logic share one shape, while compiling back into the existing snapshot pipeline avoids a parallel execution path and preserves deterministic behavior for current and future consumers.
**Debt introduced (if any):** None.

### [2026-05-12] T-E111 / T-E112 / T-E113 / T-E114 — Worldgen Preview Contract, Replay Surface, and Buffer Spike
**Decision:** Added a dedicated `WORLDGEN_PREVIEW` portal→engine message, centralized overlay-layer ids in shared types, introduced a sandbox replay scenario for landmass/climate/hydrology/assembly stages, and spiked the large-preview buffer path instead of introducing a separate transport.
**Reasoning:** The preview workflow needed an explicit contract so refreshes no longer masquerade as first-load bootstrap. The replay scenario reuses the normal engine viewport and captured stage snapshots, while the shared overlay registry keeps portal and engine tooling aligned on the same ids. The spike numbers showed `generateMapBuffer()` is still tiny compared with worldgen synthesis on large maps (`48x48`: ~71.78ms synthesis vs ~1.02ms buffer packing; `80x80`: ~166.45ms synthesis vs ~1.90ms buffer packing), so a dedicated preview buffer path is not worth the extra complexity yet.
**Debt introduced (if any):** None.

### [2026-05-12] T-P017 / T-P019 / T-P020 / T-P021 / T-P023 / T-P024 / T-P025 — Mapgen Studio Authoring Surface
**Decision:** Added a preset library, a basic/expert control split, canonical recipe import/export, local saved generators, intermediate stage inspection, expert-mode regeneration debounce, and a node-editor spike recommendation inside Mapgen Studio.
**Reasoning:** The portal now has the practical authoring tools needed for the recipe-backed generator contract without inventing a second worldgen path. Presets stay deterministic because they resolve through the same recipe flow, recipe import/export uses the logic-owned parser and canonical JSON, saved generators live as normalized recipes in localStorage, stage inspection reuses the preview/stage contract, and expert-mode debounce keeps large maps responsive while users tune settings. The node-editor spike concluded that grouped expert controls already cover the current authoring problem with less complexity.
**Debt introduced (if any):** None.

### [2026-05-12] `/play` Map-First Shell Refactor
**Decision:** Refactored `/play` into a map-first viewport by removing the full-screen atmospheric veil, replacing the permanent left debug rail with a compact world HUD plus contextual legend and tile inspector, and moving studio controls into a collapsed-by-default right dock with local persistence (`civ.play.dock-state.v1`).
**Reasoning:** The earlier shell made the engine read like a background behind two UI columns. Treating the renderer as the literal base layer keeps the map visually primary, while local panel chrome still preserves readability. The lighter left HUD keeps summary data and inspection available without boxing in the viewport, and the collapsible dock retains the full worldgen tooling without forcing it to dominate every first impression of `/play`.
**Debt introduced (if any):** Browser automation transport was flaky during the final visual pass, so acceptance here is backed by portal typecheck plus live dev-server verification rather than a captured automation screenshot.

### [2026-05-13] T-L140 / T-L141 / T-L142 / T-L143 — Composite Landmasses, Climate Controls, Tectonics, and Lake Variety
**Decision:** Added advanced shared worldgen controls for secondary landmass compositing, equator thickness, rainforest density, tectonic plate density, mountain uplift falloff, inland lake density, and inland lake variation, then wired them through recipe normalization and the existing deterministic generator.
**Reasoning:** ADR-001, ADR-005, ADR-007, and ADR-008 all push us toward keeping worldgen deterministic, typed, and pipeline-driven while still making the generator more expressive. Extending the shared settings and recipe surface let us add quadrant blending, climate tuning, mountain control, and lake variety without creating a second execution path or leaking generator rules into the portal.
**Debt introduced (if any):** None.

### [2026-05-14] T-P030 — Advanced Worldgen Studio Controls
**Decision:** Promoted the new landmass compositing, climate, tectonic, mountain, and inland lake settings into grouped expert controls in Mapgen Studio, while keeping recipe import/export and saved generators as the canonical persistence layer.
**Reasoning:** The live `/play` check showed the renderer path works once the engine server is running, but the studio only exposed legacy map type, seed, river, size, and wrap controls. Adding grouped controls is lower-risk than shipping the dormant node-editor spike and directly supports the current balancing goals: more mountain control, rainforest control, quadrant blending, and lake variety without JSON hand-editing.
**Debt introduced (if any):** None.

### [2026-05-18] T-X015 — Production Relief Visual Recovery
**Decision:** Added a `gameDemo` render profile for `/play` reliefs, a dense `Relief Stress Test` sandbox scenario, and relief-heavy benchmark rows for portal prep and buffer generation.
**Reasoning:** PR 36's fastest production profile protected frame budget but flattened hill and mountain identity; a bounded middle profile keeps ADR-005's tile-buffer contract and ADR-006's TSL path intact while giving the demo map readable relief without falling back to the expensive rich shader baseline.
**Debt introduced (if any):** None.

### [2026-08-08] T-X020 — Portal-Side Scene Adapter Extraction
**Decision:** Routed landing `INIT_MAP`, `/play` `WORLDGEN_PREVIEW`, and overlay updates through one pure portal adapter, including renderer-safe city projection, active-player border derivation, and a gameplay-scene resend fingerprint.
**Reasoning:** Centralizing translation preserves ADR-003's portal/engine ownership boundary while continuing to emit ADR-005-compatible payloads for the ADR-006 renderer and ADR-007 axial map model; the fingerprint prevents gameplay-only state changes from being silently hidden behind world-view resend keys.
**Debt introduced (if any):** None in the adapter; reconnect queue compaction and rejected-overlay diagnostics were recorded in the portal and engine backlogs.

### [2026-08-10] T-X021 — Protocol Lane Classification and Doc Sync
**Decision:** Classified every active portal/engine message into an exhaustive lane and direction map, canonicalized previously ad hoc wheel/debug messages and clicked-hex validation, typed the portal outbound bridge, and made reconnect queuing retain only the latest reconstructive bootstrap.
**Reasoning:** ADR-003 requires the display-only engine boundary to remain explicit, while ADR-014 requires TypeScript to own contract shape; compile-time-exhaustive metadata and source-derived runtime direction checks keep code and documentation synchronized and prevent stale input from replaying after reconnect.
**Debt introduced (if any):** None. Deep payload/origin hardening and telemetry normalization remain in the existing T-X023 and T-X024 tasks.

### [2026-08-10] T-X023 — Engine Message Validation and Trust Boundary
**Decision:** Added one protocol-owned deep parser for every portal-to-engine message, routed engine ingestion through a shared source/origin-verifying transport, required matching configured and referrer origins in embedded production, and made partial-message application return explicit scene-preserving fallback results.
**Reasoning:** ADR-003 requires untrusted portal traffic to cross a narrow display-only boundary; ADR-005, ADR-006, and ADR-007 require accepted scene data to preserve the renderer and axial-world contracts; ADR-014 requires the TypeScript protocol source to own runtime contract truth instead of scattered component guards.
**Debt introduced (if any):** None. Readiness and telemetry normalization remain assigned to T-X024.

### [2026-08-10] T-X022 — Lightweight Scene Delta Expansion
**Decision:** Added bounded, protocol-owned unit, selection, and visibility deltas; limited full-scene invalidation to structural projections; and kept an authoritative bootstrap as the explicit budget, topology, and reconnect fallback.
**Reasoning:** ADR-003 requires the engine to receive presentation projections rather than gameplay authority; ADR-005, ADR-006, and ADR-007 require deltas to preserve the renderer buffer and axial-world contracts; and ADR-014 requires validation and lane ownership to remain in the TypeScript protocol source. Keeping selection separate from imperative focus prevents UI intent from silently becoming a camera command, while atomic application preserves the last valid scene when a reference is stale.
**Debt introduced (if any):** None. Existing large-map overlay scaling debt remains tracked by D-010.

### [2026-08-10] T-X024 — Readiness and Performance Telemetry Normalization
**Decision:** Replaced ad hoc readiness and performance payload interpretation with a versioned protocol-owned runtime context, phase-specific metric schemas, deep engine-to-portal parsing, and one portal telemetry reducer shared by the production handshake and QA probes.
**Reasoning:** ADR-003 requires operational messages to stay outside gameplay authority and cross one trusted iframe boundary; ADR-005 and ADR-006 make the shared viewport the correct source for comparable scene and frame measurements; ADR-014 requires TypeScript to own the versioned runtime schema and validation rules. Including environment, render profile, scenario, sample size, threshold, and timestamps lets sandbox and `/play` captures be compared without page-local assumptions.
**Debt introduced (if any):** None. T-X014 continues to own performance-target improvement, and existing overlay scaling debt remains tracked by D-010.

### [2026-08-10] T-L161 — Versioned Rules-Pack Compiler
**Decision:** Added a TypeScript-owned, JSON-file-backed rules-pack boundary with deterministic layer/dependency composition, explicit overrides, deep DSL validation, hard reference resolution, handler catalogs, immutable indexes, and a stable compiled hash.
**Reasoning:** ADR-001 requires future saves and replays to bind to deterministic rules, ADR-002 favors explicit registries over hidden dispatch behavior, and ADR-014 requires inert JSON content to compile through an authoritative TypeScript schema. Failing compilation on missing references or handlers prevents incomplete DLC, persona, mode, and scenario data from degrading into silent no-ops.
**Debt introduced (if any):** None. Runtime DSL execution, migration of existing logic registries, and the save/restore/replay hash gate remain intentionally assigned to subsequent Wave 1 tasks.

### [2026-08-10] T-L162 — Pack-Backed Bootstrap, Save, and Replay
**Decision:** Bound compiled rules identity and a standard-start content profile to real logic bootstrap, then added an opt-in session subpath whose versioned saves restore exclusively by replaying a full validated command log and matching the expected canonical state hash.
**Reasoning:** ADR-001's replay promise requires initial inputs, rules identity, and every command to be explicit; ADR-002 requires the session wrapper to stay above the frozen command dispatcher; ADR-014 requires static start data and save envelopes to remain inert, versioned, and validated. Rebuilding instead of trusting a state blob turns rules drift or nondeterministic execution into a hard restore failure.
**Debt introduced (if any):** None in the persistence contract. Full-state hashing on every session dispatch is intentionally opt-in and an incremental/checkpointed production optimization is recorded in the logic backlog before large-map portal adoption.

### [2026-08-10] T-X025 — Authoritative Play World
**Decision:** Generate the portal world once, bootstrap `GameState` from that exact snapshot, project every live `/play` scene from the current state map via `INIT_MAP`, and reserve `WORLDGEN_PREVIEW` for explicit stage inspection.
**Reasoning:** ADR-001 requires commands and replay to operate on the same world the player sees; ADR-003 makes the portal-owned state the only gameplay authority across the renderer boundary; ADR-014 requires retained worldgen data to remain inert analysis rather than a second runtime source. Map fingerprinting excludes unit occupancy and visibility because their bounded protocol deltas already own those changes, but forces replacement for renderer-relevant structural mutations.
**Debt introduced (if any):** None. Incremental tile deltas remain intentionally out of scope until map replacement cost warrants a new protocol lane.

### [2026-08-10] T-P034 — Play Canvas Selection
**Decision:** Route validated `HEX_CLICKED` coordinates into a pure `useGameStore` resolver that deterministically selects or cycles active-player units, preserves an active unit for target picks, and otherwise selects inspectable units or tiles; stage-preview clicks use a separate local inspector selection.
**Reasoning:** ADR-003 keeps the renderer display-only, ADR-004 assigns game-facing selection to the logic bridge rather than the camera store, and ADR-010 provides the stable functional layers used to order stacked units. Separating preview inspection prevents tooling interactions from leaking into live gameplay selection.
**Debt introduced (if any):** None. Right-click command dispatch and path previews remain later Wave 2 interaction work.

### [2026-08-10] T-P035 — Live Play HUD
**Decision:** Removed the placeholder `CivHUD` from production `/play` and mounted one compact `useGameStore`-backed command layer together with the existing functional unit toolbar, city detail panel, and authoritative minimap.
**Reasoning:** ADR-003 requires visible renderer state and portal controls to describe the same authoritative game, while ADR-004 requires UI state to subscribe to the logic bridge rather than a parallel decorative model. Keeping the header compact preserves the map-first shell while exposing live turn, player, economy, selection, navigation, and typed End Turn dispatch.
**Debt introduced (if any):** None. Technology/civic selection and production-choice binding remain explicitly assigned to the next Wave 2 decision-surface slice.

### [2026-08-10] T-P036 — Live Research, Civic, and Production Decisions
**Decision:** Replaced the hardcoded technology/civic presentations with live progression views sourced from `TECH_NODES`, `CIVIC_NODES`, and active-player progress, and exposed the logic-owned unit/building catalogs through the selected-city production queue.
**Reasoning:** ADR-002 requires every player intent to pass through a registered typed command, ADR-003 keeps gameplay authority in the portal-owned state machine, ADR-004 keeps visible decisions subscribed to the logic bridge, and ADR-014 requires TypeScript-owned schemas and DAGs rather than independently maintained UI data. Validator-backed buttons make unavailable prerequisites, foreign-city production, and duplicate queue entries visible without inventing UI-only rules.
**Debt introduced (if any):** None in the binding. Production completion identifiers, blocked spawn retention, technology/district production prerequisites, and expansion of the minimal progression DAGs remain explicit subsequent logic/content work.

### [2026-08-10] T-L163 — Runtime Command, Production, and Combat Integrity
**Decision:** Pinned player-scoped commands to the active turn, normalized catalog unit identifiers through a complete runtime-template resolver, retained completed unit production while local layer slots are blocked, and made combat update entities, tile IDs, and layer slots as one atomic result.
**Reasoning:** ADR-001 requires the same command log to replay into the same authoritative occupancy, ADR-002 requires validation before every mutation, ADR-010 defines `units`, `Tile.unitIds`, and `unitSlots` as one stacking truth, and ADR-014 requires catalog-to-runtime translation to be explicit and typed. Preserving completed production avoids silent asset loss; consuming attack movement and advancing only legal melee victories gives the turn model one deterministic combat action without adding a parallel action-point source.
**Debt introduced (if any):** None in these invariants. Production technology/resource/district prerequisites, air-unit movement semantics, multi-attack promotions, city combat, and AI turn automation remain later mechanics work.

### [2026-08-10] T-X026 — Deterministic Browser Save and Replay Restore
**Decision:** Versioned the save/session initial contract with exact bounded map dimensions, migrated valid v1 square saves without changing their state-hash algorithm, made the authoritative portal store session-backed, and added one local browser save slot that restores exclusively through verified command replay.
**Reasoning:** ADR-001 requires the world, rules identity, command history, and restored hash to describe one deterministic game; ADR-003 and ADR-004 require a successful restore to replace portal authority once and let existing bounded scene lanes project the result; ADR-014 requires save payloads to remain inert, versioned, and strictly validated. Recording dimensions closes the mismatch between the rectangular live viewport and the earlier square replay bootstrap without trusting a state blob.
**Debt introduced (if any):** Long command logs still perform full replay and full-state hashing. Checkpoints, incremental hashing, multiple/cloud slots, and file import/export remain later persistence work.

### [2026-08-17] T-X027 — Pack-Backed Early-City Food and Growth Loop
**Decision:** Replaced the legacy four-channel economy aliases with the canonical six Civilization yields, projected Farm and Granary rules from the compiled pack, made worked plots an explicit validated city assignment, and advanced Food, Housing, growth, Production, Gold, Faith, Science, and Culture through one deterministic city calculation. The live portal now exposes those values and commands, while the renderer resolves direct clicks against a CPU gameplay plane because the visible tile transforms are GPU-driven.
**Reasoning:** ADR-001 requires the same seeded commands and content identity to reproduce the same city state; ADR-002 requires citizen and production intent to cross registered typed commands; ADR-003 and ADR-004 require the display-only renderer and live portal controls to reach the authoritative state machine; ADR-014 requires gameplay values to originate in inert compiled content rather than UI constants or legacy aliases. Establishing this narrow Farm-to-Granary-to-growth loop gives later Wave 3 city, district, Amenity, and leader work a correct yield and population foundation.
**Debt introduced (if any):** None in the delivered loop. Amenities, specialists, purchases, exact terrain balancing, broader pack projections, and wrapped-band duplicate pick normalization remain explicit later Wave 3 mechanics rather than hidden compatibility paths.
