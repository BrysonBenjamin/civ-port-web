# `@civ/logic` Implementation Audit

Last updated: 2026-05-20

This document is a static audit of `packages/logic` as currently checked in. It answers three questions:

1. What is actually implemented in the package today?
2. What can this package already produce that is useful for assets, previews, or visuals?
3. How close is the current structure to an advanced modding-friendly architecture?

This audit is based on source inspection in the current worktree. Runtime verification is currently limited because this worktree does not have `node_modules` installed, so `vitest` and `tsc` could not be executed here.

## Executive Summary

`@civ/logic` is no longer just a turn-resolution package. It is currently three things at once:

- A deterministic headless gameplay engine built around `produceNextState()`.
- A substantial procedural worldgen and preview-data package.
- A partially data-driven rules framework with modifiers, events, policy cards, and progression.

The strongest areas right now are:

- Deterministic world generation and world-analysis outputs.
- Clear action and system separation.
- Early mod-friendly seams such as runtime action registration, a data-first modifier model, static blueprint dictionaries, and an event bus.

The weakest areas right now are:

- Event-driven mechanics are not fully wired into actual gameplay flow yet.
- Multiple parallel data models exist for units, techs, and civics.
- The modifier system is only partially adopted across the engine.
- The package has no first-class mod manifest, loader, registration API, or system/plugin registration layer yet.

## Current Package Surface

## Core Runtime

The package’s primary gameplay entry point is:

- `src/state/store.ts`
  - `produceNextState(state, command)`
  - Handles all player commands through the action registry.
  - Handles `END_TURN` specially by running the systems pipeline and rotating the active player.

Supporting runtime structure:

- `src/actions/registry.ts`
  - Command string to handler mapping.
  - Includes `registerAction()` for runtime extension.
- `src/systems/pipeline.ts`
  - Ordered end-of-turn pipeline.
  - Applies registry-backed modifiers, then runs gameplay systems.
- `src/state/gameLoop.ts`
  - Thin `tick()` wrapper around the same pipeline.

## Implemented Action Handlers

There are 14 checked-in action handlers:

- `MOVE_UNIT`
- `FOUND_CITY`
- `ATTACK`
- `BUILD_IMPROVEMENT`
- `ADD_TAG`
- `SET_GLOBAL_MODIFIER`
- `PLACE_DISTRICT`
- `SWAP_POLICIES`
- `SET_RESEARCH`
- `IMPROVE_TILE`
- `HARVEST_FEATURE`
- `HARVEST_RESOURCE`
- `DECLARE_WAR`
- `QUEUE_PRODUCTION`

What these cover in practice:

- Basic tactical movement and combat.
- City founding and territory claiming.
- District placement.
- Queue-based production.
- Builder-style tile improvement and harvesting loops.
- Government/policy swapping.
- Science/culture research targeting.
- Simple global toggle modifiers.
- War declaration for diplomacy state.

## Implemented Systems

The end-of-turn pipeline currently runs these systems in order:

1. `runProductionSystem`
2. `runGrowthSystem`
3. `runHealingSystem`
4. `runVisibilitySystem`
5. `runProgressionSystem`
6. `runResourceSystem`
7. `runLoyaltySystem`
8. `runGrievanceDecaySystem`

Subsystems present in `src/systems/`:

- Economy
  - Production
  - Growth
  - District adjacency solver
- Progression
  - Science/culture node advancement
  - Eureka boost application
  - Tech tree and civic tree node data
- Resources
  - Strategic stockpile accumulation
  - Deficit penalties
- Diplomacy
  - Grievance accumulation and decay
  - Era score listeners
- Loyalty
  - Pressure calculation
  - Rebellion handling
- Visibility
  - Fog of war recomputation
- Healing
  - Unit healing

## World and State Model

`src/types.ts` now models more than the original “units plus tiles” engine:

- World
  - Map tiles, terrain, features, resources, improvements
  - Districts
  - Unit slot occupancy per hex
- Entities
  - Units
  - Cities
  - Religions
- Players
  - Treasury
  - Visibility
  - Legacy `techUnlocks`
  - Policy/government state
  - Research progress
  - Resource ledgers
  - Grievances
  - Era score / current era / historic moments
- Meta
  - Turn
  - Phase
  - Action history
  - Legacy `globalModifiers`
  - Modern `activeModifiers`
  - Deterministic `randomSeed`

Notable gameplay structures already present:

- `District`
- `ProductionQueueItem`
- `ResourceLedger`
- `ActiveGovernment`
- `ResearchProgress`
- `ActiveModifier`

## Data Registries and Blueprints

The package contains several internal data dictionaries:

- `UNIT_BLUEPRINTS`: 73 entries
- `DISTRICT_BLUEPRINTS`: 17 entries
- `BUILDING_BLUEPRINTS`: 25 entries
- `TECH_BLUEPRINTS`: 51 entries
- `CIVIC_BLUEPRINTS`: 30 entries

There is also a second progression model used by the active runtime:

- `TECH_NODES`: 5 entries
- `CIVIC_NODES`: 3 entries

This means the repo already contains a lot of content-shaped data, but only part of that data is actively driving runtime logic today.

## Events and Modifiers

The package includes two important extension-oriented subsystems:

- Event bus
  - Typed event union in `src/events/events.ts`
  - Runtime singleton bus in `src/events/bus.ts`
  - Bootstrap in `src/events/setup.ts`
- Modifier engine
  - Pure modifier data types
  - Scope and requirement filtering
  - Derived stat resolution
  - Registry-backed modifier expansion from city, district, building, and unit blueprints

This is the clearest sign that the package is already moving toward a moddable rules engine, even if it is not fully there yet.

## What Is Implemented and Usable Today

## Gameplay Mechanics Already Present

The following loops are real and materially implemented:

- Turn sequencing with active-player rotation
- Movement and adjacency-aware targeting
- Basic combat with retaliation and XP gain
- Settling and starting territory creation
- District placement validation for at least special cases like encampments and aqueducts
- Production queue progression and building completion
- Tile improvement placement with builder charges
- Feature and resource harvesting
- Growth and housing checks
- Visibility updates from unit positions
- Tech/civic progress accumulation and node unlocking
- Policy-card slot validation and modifier mounting
- Strategic resource generation and deficit penalties
- Loyalty pressure, city rebellion, and free-city flips
- War declaration and grievance accumulation/decay

## Systems That Are Present but Narrow

These are implemented, but currently slimmer than their data model suggests:

- Progression
  - Runtime uses a small `TECH_NODES` / `CIVIC_NODES` DAG, not the larger blueprint dictionaries.
- Modifier registry
  - Only a handful of modifier IDs currently resolve into real effects.
- Event system
  - The event model is broader than the emitters currently wired into actions/systems.

## Worldgen and Visual-Ready Capabilities

`@civ/logic` can already generate a lot of output that is directly useful for rendering, previews, overlays, tools, and authored-content workflows.

## Procedural World Output

The package can generate:

- Final hex tile maps via `generateHexMap()`
- Full world snapshots via `generateWorldSnapshot()`
- Stage-capture world synthesis via `generateWorldSynthesis()`

These outputs include:

- `map`
  - Final resolved tile records
- `sampledTiles`
  - Intermediate climate/tectonic/elevation samples
- `riverPaths`
  - Structured river path geometry
- `debug`
  - Per-tile diagnostic data
- `summary`
  - Aggregated world metrics
- `spawnScores`
  - Per-tile spawn scoring
- `spawnRecommendations`
  - Ranked start-position candidates
- `stages`
  - Captured snapshots for landmass, climate, hydrology, and assembly when requested

## Visual and Preview Helpers Already in Logic

The package can already produce data specifically meant for visualization:

- Overlay colors
  - `src/worldgen/overlay.ts`
  - `buildWorldgenOverlayColorsFromTiles()` returns an RGBA `Float32Array`
  - Supports terrain-adjacent overlays such as elevation, moisture, temperature, tectonic, hydrology, and ownership
- Stage preview feeds
  - The portal builds replay/preview scenes from logic’s stage snapshots
- Ordered tile lists
  - `sortWorldgenTilesByAxialRowMajor()`
  - Useful for deterministic buffer construction
- Authored-world analysis
  - `generateAuthoredWorldSnapshot()`
  - Converts a manually-authored tile map into the same analysis/debug/spawn format as procedural worlds
- Audit and comparison data
  - `buildWorldgenAuditMetrics()`
  - Summary metrics suitable for dashboards and tuning tools

## Recipe and Tooling Support

The worldgen layer also supports tool-facing workflows:

- Canonicalized worldgen settings
- Preset definitions
- Validation and parsing of recipe-like worldgen inputs
- Capture-aware stage generation
- Deterministic substream PRNG derivation for reproducible tuning

This means the logic package already supports “content tooling” and “preview tooling,” not just in-game simulation.

## What Logic Can and Cannot Make for Visuals Right Now

What it can make:

- Hex tile state for renderers
- Elevation/moisture/temperature/tectonic overlay buffers
- River path data
- Stage replay snapshots
- Spawn heatmaps
- World summary and audit metrics
- Analyzed snapshots from hand-authored maps

What it does not make by itself:

- Meshes
- Materials
- Textures
- Sprites
- Models
- Shaders
- UI components
- Final art assets

Those still live in `@civ/math`, `@civ/assets`, the engine renderer, and the portal.

## Review Findings

These findings matter both for current correctness and for future modding.

### 1. Event-driven rules are not initialized in the actual portal runtime

`setupEventBus()` explicitly says it must be called once before the first real `produceNextState()` usage, but the active portal store does not call it.

Relevant files:

- `packages/logic/src/events/setup.ts`
- `apps/portal/src/store/useGameStore.ts`

Impact:

- Eureka listeners will not run in portal gameplay.
- Grievance listeners will not run in portal gameplay.
- Era score listeners will not run in portal gameplay.
- Any future mod hook built on the event bus will appear “registered in source” but remain inactive in the actual app unless bootstrap happens elsewhere.

### 2. `FOUND_CITY` never emits the `CITY_FOUNDED` event it is designed around

The event type exists and both eureka/era-score blueprints rely on it, but `FoundCityAction.perform()` only mutates state and logs text.

Relevant files:

- `packages/logic/src/actions/handlers/foundCity.ts`
- `packages/logic/src/events/events.ts`
- `packages/logic/src/systems/progression/eurekaListener.ts`
- `packages/logic/src/systems/diplomacy/eraScoreListener.ts`

Impact:

- City-founded eurekas and historic moments are structurally defined but currently unreachable from normal gameplay.

### 3. Combat does not emit the combat events that progression and era hooks depend on

The event model includes `COMBAT_WON` and `UNIT_KILLED`, but `AttackAction.perform()` resolves combat without dispatching either event.

Relevant files:

- `packages/logic/src/actions/handlers/attack.ts`
- `packages/logic/src/events/events.ts`
- `packages/logic/src/systems/progression/eurekaListener.ts`

Impact:

- Combat-based eureka hooks are dead.
- Future combat-triggered mods would have to patch the attack action directly instead of relying on the event layer.

### 4. `FOUND_CITY` uses a module-level mutable counter, which breaks strict state determinism

`let cityCounter = 0` lives outside `GameState`, and city IDs are derived from `++cityCounter`.

Relevant file:

- `packages/logic/src/actions/handlers/foundCity.ts`

Impact:

- Replaying the same state and command sequence in a fresh process can produce different city IDs.
- Snapshots do not fully capture game identity state.
- Mods that rely on stable event/entity IDs will inherit nondeterministic behavior.

### 5. The modifier layer is only partially connected to the blueprint content

The blueprint dictionaries reference 121 distinct `MOD_*` IDs, while `MODIFIER_REGISTRY` currently defines only 4 entries.

Relevant files:

- `packages/logic/src/blueprints/data/*.ts`
- `packages/logic/src/modifiers/registry.ts`
- `packages/logic/src/modifiers/apply.ts`

Impact:

- Much of the content-shaped data reads like “implemented content,” but most modifier-backed behavior is still declarative scaffolding.
- This is a major gap for advanced modding, because it is unclear whether adding data is enough or whether engine code still needs to grow with it.

### 6. The engine still uses two modifier systems

`GameState` contains both legacy `globalModifiers` and the newer `activeModifiers`, and some core systems still read the legacy store directly.

Relevant files:

- `packages/logic/src/types.ts`
- `packages/logic/src/systems/economy/productionSystem.ts`
- `packages/logic/src/systems/economy/growthSystem.ts`

Impact:

- There is not yet a single authoritative way for mods to alter game rules.
- A mod author would need to know which mechanics are data-driven and which still require legacy flags.

### 7. There are duplicate content models for some domains

Examples:

- `UNIT_TEMPLATES` in `types.ts` versus `UNIT_BLUEPRINTS`
- `TECH_BLUEPRINTS` / `CIVIC_BLUEPRINTS` versus active runtime `TECH_NODES` / `CIVIC_NODES`

Impact:

- The package currently has multiple “sources of truth.”
- This makes modding risky because it is unclear which registry a mod should extend to affect real gameplay.

### 8. Existing docs lag the implementation

`packages/logic/docs/logic-roadmap.md` still describes a much smaller package surface and a `state/initial.ts` stub, even though the package now includes worldgen, events, loyalty, diplomacy, resources, and more.

Impact:

- Onboarding, modding, and future feature work are all harder because the nearest canonical doc understates the real system.

## Modding Readiness Assessment

## What Already Helps Modding

Several design choices are good foundations for an advanced modding story:

- Action registry
  - Command handlers are isolated and runtime-registerable.
- Event bus
  - Side effects can be expressed as listeners instead of hardcoded action coupling.
- Modifier engine
  - Plain-data effects, scopes, and requirements are a good fit for content-driven rules.
- Blueprint dictionaries
  - Units, buildings, districts, techs, and civics are already stored as data objects.
- Deterministic worldgen substreams
  - Good for reproducible modded map generation.
- Worldgen recipe layer
  - Good starting point for user-authored content packs and scenario presets.

## What Still Blocks Advanced Modding

The current structure is not yet “easy to mod” in the way a mature mod platform would need.

### Static command typing still assumes compile-time ownership

`registerAction()` exists, but the public runtime still revolves around the compile-time `Command` union. That is good for app code safety, but it is not a true plugin surface yet.

Practical consequence:

- Runtime JS mods can register actions.
- Type-safe external mods cannot cleanly extend the command model through the public API alone.

### Systems are not runtime-registerable

Actions can be registered dynamically, but the systems pipeline is still a fixed array in source.

Practical consequence:

- A mod can inject a verb more easily than it can inject a new passive rules phase.

### Content registries are not unified

The package has a lot of blueprint data, but some of it is not the active runtime source of truth.

Practical consequence:

- A mod author can add data to the “wrong” registry and see no gameplay effect.

### No first-class mod loading contract exists

There is no checked-in concept such as:

- `LogicMod`
- `registerSystem()`
- `registerModifierTemplate()`
- `registerBlueprintPack()`
- content-pack manifests
- dependency/order resolution
- conflict resolution semantics

Practical consequence:

- The package has extension-shaped internals, but not yet an extension platform.

### Many content references are still placeholders

A large amount of content data references modifier/action/unlock IDs that are not fully resolved by runtime behavior today.

Practical consequence:

- A future mod system built on top of the current content dictionaries would inherit a lot of silent no-op behavior unless validation becomes much stricter.

## Recommended Path to Advanced Modding

If advanced modding is a serious future goal, the most valuable next steps are structural rather than content-heavy.

### 1. Unify sources of truth

Choose one canonical model each for:

- Units
- Buildings
- Districts
- Technologies
- Civics
- Starting unit templates

The active runtime should consume the same registries that content authors and mod authors extend.

### 2. Finish the event architecture before expanding it

Before adding more event-driven content:

- Call `setupEventBus()` from the real app bootstrap path.
- Make core actions emit the events their listeners depend on.
- Add validation or tests that assert “every listener-triggering mechanic has at least one emitter.”

### 3. Finish the modifier migration

Move remaining rule toggles away from `globalModifiers` and toward `activeModifiers` or a successor data-driven layer.

Target outcome:

- One authoritative rule-modification path for both built-in content and mods.

### 4. Add runtime registry APIs beyond actions

The package likely needs explicit registration surfaces for:

- Systems
- Modifier templates
- Blueprint packs
- Event listeners
- Worldgen presets / recipe packs

These should be registered declaratively, with deterministic ordering rules.

### 5. Add validation as a first-class feature

For modding, silent failure is dangerous. The engine should validate:

- Unknown modifier IDs referenced by blueprints
- Unknown unlock IDs
- Duplicate registry keys
- Invalid system ordering dependencies
- Invalid event names
- Invalid scope/requirement combinations

The current worldgen recipe validation is a good model for this.

### 6. Put identity state into `GameState`

Anything that affects deterministic replay or generated IDs should live in `GameState`, not module-level variables.

Examples:

- Next city ID
- Next spawned-unit ID sequence if that ever becomes dynamic
- Next generated great-person / event / artifact IDs

### 7. Introduce a real mod contract

A future mod-facing surface could look conceptually like:

```ts
interface LogicMod {
  id: string;
  register(context: LogicModContext): void;
}

interface LogicModContext {
  registerAction(action: RuntimeAction): void;
  registerSystem(system: RuntimeSystem, options?: { before?: string; after?: string }): void;
  registerModifierTemplate(id: string, template: ModifierTemplate): void;
  registerBlueprintPack(pack: BlueprintPack): void;
  registerWorldgenPreset(preset: WorldgenRecipePresetDefinition): void;
  registerEventListener(type: GameEvent["type"], listener: EventListener): void;
}
```

The important part is not this exact shape. The important part is giving mods a deterministic, validated, data-first way to participate in the same registries the base game uses.

## Bottom Line

`@civ/logic` is already a strong base for a moddable engine, but it is not yet a finished mod platform.

Today it is best described as:

- Good for deterministic gameplay evolution
- Strong for worldgen previews and render-ready diagnostic data
- Promising for data-driven rules
- Not yet fully coherent as a single extension surface

If the goal is “advanced modding later,” the right answer is yes, the current structure is heading in the right direction. The answer is also no, not yet easy, because the package still needs registry unification, event completion, full modifier migration, and explicit runtime registration APIs.
