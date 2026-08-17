# Parallel Development Strategy

## Engine Visuals → IPC Layer → Logic Core

Last updated: 2026-05-20

## Goal

Create a development strategy that lets the team move fast in parallel without
waiting for the entire gameplay engine to be "finished." The recommended order
 is:

1. Front-load visual development for the engine
2. Harden the communication contract between portal and engine
3. Continue logic development only where it unlocks or stabilizes the first two lanes

This is intentionally not a "finish logic first" plan. The renderer, portal
shell, and gameplay core are already mature enough to benefit from parallel
delivery, as long as the boundaries stay disciplined.

## Strategy Summary

Treat the project as three coordinated but separate products:

- `apps/engine` is the visual client
- `packages/protocol` is the contract boundary
- `packages/logic` is the authoritative simulation core

The engine should be allowed to advance aggressively on readability,
atmosphere, content coverage, and inspection tooling without waiting for final
game rules. The protocol layer should become the stability shield that prevents
engine and portal work from thrashing each other. Logic should then prioritize
determinism, event completeness, and canonical data ownership over sheer
feature count.

## Operating Principles

- Keep the engine display-only. No command validation, no simulation
  ownership, no hidden gameplay state.
- Keep the portal as the orchestration shell. It owns `useGameStore`,
  selection state, route-level UX, and all postMessage traffic.
- Keep `packages/protocol` as the only cross-process language.
- Keep logic deterministic and serializable first, feature-rich second.
- Prefer stable snapshots and derived view data over chatty, tightly-coupled
  real-time message flows.
- Add new simulation depth only when it unlocks visible player value or removes
  contract ambiguity.

## Recommended Team Topology

Use four parallel lanes with clear ownership:

- Lane A: Engine visuals
  - Owns `apps/engine`
  - Builds terrain, relief, feature, resource, improvement, unit, and overlay
    presentation
- Lane B: Portal play shell
  - Owns `apps/portal`
  - Builds HUD, inspectors, minimap, selection UX, production/research
    controls, mapgen UI, and iframe orchestration
- Lane C: Contract and transport
  - Owns `packages/protocol` plus portal/engine adapters
  - Defines scene payloads, interaction events, overlay updates, perf
    telemetry, validation, and message lifecycle
- Lane D: Logic core
  - Owns `packages/logic`
  - Stabilizes determinism, canonical registries, event emission, modifiers,
    and simulation coverage

The lanes should collaborate, but they should not block on each other by
default.

## Phase 1: Visual-First Engine Development

### Objective

Make the engine visually excellent and development-friendly before waiting for
full gameplay completeness.

### Why this comes first

The engine already has enough input data today to support meaningful visual
work:

- map tiles
- features
- relief
- resources
- improvements
- units
- overlay colors
- worldgen stage previews
- perf capture metadata

This means visual quality, readability, and content coverage can advance now,
even if some deeper game systems are still evolving.

### What the engine team should build in parallel now

#### 1. Terrain and readability baseline

- Terrain material quality
- Relief silhouette readability
- Water/coast/lake separation
- River and cliff legibility
- Fog/visibility clarity
- Camera defaults, selection readability, hover feedback

#### 2. World content coverage

- Feature instancing
- Resource model instancing
- Improvement visual integration
- Yield/resource billboard language
- Distinct city center and district representation
- Better unit silhouettes and state markers

Relevant active tasks already point in this direction:

- `T-E102` exhaustive feature instancing
- `T-E103` resource model instancing
- `T-E105` improvement mesh integration
- `T-E106` yield/resource billboards
- `T-E118` relief/feature/resource inspectors

#### 3. Engine-side tooling

- Studio and sandbox fixture expansion
- Visual regression scenes
- Worldgen stage replay polish
- Tile/resource/feature inspectors
- Perf instrumentation surfaced through protocol events

#### 4. Scene fixture library

The engine team should not depend on live portal play for daily iteration.
Maintain fixture categories:

- tiny 3x3 material fixtures
- medium readability maps
- relief stress maps
- feature saturation maps
- resource-heavy maps
- improvement/district showcase maps
- late-game clutter maps

### Engine work rules

- Build against `INIT_MAP`, `WORLDGEN_PREVIEW`, and fixture-fed scene data
- Do not wait for final combat, diplomacy, or policy behavior
- Do not add gameplay branching into renderer code
- If a visual needs new data, request it through `packages/protocol`, not by
  importing logic state directly into the engine

### Deliverable for Phase 1

By the end of this phase, the engine should be visually compelling and capable
of rendering most gameplay-relevant map content from stable snapshots, even if
the simulation is still incomplete.

## Phase 2: Communication Layering Between Portal and Engine

### Objective

Turn the protocol boundary into a stable contract so the engine and portal can
ship independently without constantly breaking each other.

### Source of truth

Use `packages/protocol/src/index.ts` as the canonical contract. The markdown
IPC doc should follow it, not the other way around.

### Contract model

Split communication into four message categories.

#### 1. Scene bootstrap and replacement

Use for large authoritative scene payloads:

- `INIT_MAP`
- `WORLDGEN_PREVIEW`

These should carry full scene snapshots and be treated as replace-the-world
messages.

#### 2. Lightweight visual deltas

Use for changes that do not require full scene replacement:

- `UPDATE_OVERLAY`

The active bounded additions are:

- `UPDATE_UNITS`
- `UPDATE_SELECTION`
- `UPDATE_VISIBILITY`
- `UNIT_MOVE`
- `FOCUS_UNIT`
- `FOCUS_HEX`

#### 3. Input and intent relay

Portal to engine:

- `INPUT_CLICK`
- `INPUT_KEY`
- `INPUT_WHEEL`

Engine to portal:

- `HEX_CLICKED`
- `HEX_HOVERED`
- `HEX_UNHOVERED`

Rule: the engine may report interaction, but the portal remains the place that
interprets interaction into game commands.

#### 4. Runtime health and telemetry

Engine to portal:

- `ENGINE_READY`
- `ENGINE_PERF_METRIC`
- `ENGINE_RENDER_DEBUG`

These should be treated as first-class operational messages, not debug hacks.
The active contract now versions readiness and performance telemetry, attaches a
shared environment/render-profile/scenario context, requires named metrics per
phase, and parses engine output through `packages/protocol`. The sandbox event
log and production `/play` probe therefore consume the same events; the portal
also preserves the historical `window.__CIV_PLAY_PERF` surface for current QA
harnesses.

### Required layering work

#### A. Portal adapter layer

Create and preserve a clear portal-side translation layer:

- `GameState` / worldgen snapshot
  →
- protocol scene payload
  →
- iframe message dispatch

This keeps `useGameStore` and play UI stable even if engine payload details
evolve.

#### B. Engine validation layer

Keep engine message validation centralized:

- parse incoming message
- validate shape
- normalize into engine scene data
- reject malformed messages without crashing render state

#### C. Snapshot over chatty sync

Prefer idempotent snapshot-based messages for most state flow. Only introduce
fine-grained deltas when they materially improve performance or responsiveness.

Recommended rule:

- full snapshot for map/world/bootstrap changes
- small delta messages for overlays, focus, hover, and presentation-only state

#### D. Versioned evolution

When the message surface grows, evolve it consciously:

- additive fields preferred
- keep builders/helpers in `packages/protocol`
- introduce sequence/ack semantics only when the portal truly needs
  request-response guarantees

`sequenceId` should remain optional until the engine must confirm readiness for
specific scene transitions.

### Deliverable for Phase 2

By the end of this phase, engine and portal teams should be able to work in
parallel with confidence that:

- scene payload shape is stable
- validation exists on both ends
- expensive messages are reserved for real scene changes
- interaction semantics are clearly owned

## Phase 3: Logic Development That Supports The First Two Phases

### Objective

Do not try to "finish all logic." Finish the parts of logic that remove
contract ambiguity, preserve determinism, and unlock visible product value.

### Logic priorities in order

#### 1. Determinism and identity correctness

These are foundational because the visual layer and protocol layer both depend
on stable identifiers and replay-safe state.

Priorities:

- remove module-level generated IDs from actions
- ensure all identity-producing counters live in `GameState`
- keep `randomSeed` as the only randomness source
- preserve serializable, replay-safe state transitions

#### 2. Event completeness

The event bus should become trustworthy before more event-driven content is
added.

Priorities:

- wire `setupEventBus()` into the real application bootstrap
- emit `CITY_FOUNDED` from `FOUND_CITY`
- emit combat result events from combat resolution
- ensure built-in listeners correspond to real emitters

This matters for gameplay and for future mod/plugin hooks.

#### 3. Canonical data ownership

Reduce multiple competing sources of truth.

Priority unifications:

- unit templates vs unit blueprints
- tech blueprints vs active tech nodes
- civic blueprints vs active civic nodes
- legacy flags vs active modifier model

The goal is not immediate total cleanup, but a visible migration direction:
every gameplay concept should have one canonical runtime-extensible registry.

#### 4. Modifier migration

Move gameplay rule changes away from `globalModifiers` and toward the modern
modifier path.

Priority outcome:

- one authoritative system for scoped and conditional gameplay effects
- clearer future modding surface
- fewer hidden one-off rules in systems

#### 5. Visual-unblocking simulation work

After the above, prioritize logic features that directly improve play-facing
presentation:

- improvement/resource yield accuracy
- district/city data needed by inspectors and HUD
- visibility/fog fidelity
- ownership and diplomacy states exposed clearly enough for overlays
- unit metadata needed for visuals, badges, and selection

Only after those should deeper internal mechanics become the focus.

### What should not block visuals

These can continue later without holding engine or portal presentation hostage:

- full diplomacy depth
- full policy content coverage
- late-game content breadth
- exhaustive modifier catalog implementation
- complete tech/civic tree population
- advanced mod loader mechanics

### Deliverable for Phase 3

By the end of this phase, logic should be:

- deterministic
- event-complete for currently supported flows
- clearer about canonical registries
- much safer as the source for stable scene snapshots

## Suggested Execution Order

Use overlapping waves, not hard handoffs.

### Wave A: Visual autonomy

- Engine team advances fixtures, materials, instancing, overlays, inspectors
- Portal team advances HUD, selection UX, minimap, play shell
- Minimal logic dependency beyond stable snapshots

### Wave B: Contract hardening

- Formalize scene adapters
- Expand lightweight delta messages
- Tighten validation on both ends
- Keep perf and readiness lifecycle handling on the shared versioned telemetry
  contract

### Wave C: Logic stabilization

- Fix determinism holes
- Complete missing event emissions
- Wire real event bootstrap
- Reduce duplicate registries
- Continue modifier migration

### Wave D: Feature amplification

- Add richer logic-driven visual states
- Expand deeper gameplay content
- Introduce more runtime-extensible systems only after the contract is stable

## Definition Of Success

This strategy is working if all of the following become true:

- The engine can make visible progress every week without needing new logic
  mechanics
- The portal can change HUD and shell flows without rewriting renderer code
- The protocol package becomes the place where integration questions are solved
- Logic changes stop unexpectedly invalidating visuals because IDs, events, and
  scene payloads are stable
- New gameplay depth is added because it improves the shipped experience, not
  because the project is waiting on "completeness"

## Anti-Patterns To Avoid

- Waiting for a fully finished logic package before investing in visuals
- Letting the engine import logic directly for convenience
- Encoding gameplay decisions inside renderer code
- Expanding the protocol ad hoc from app files instead of through
  `packages/protocol`
- Building UI directly against unstable internal logic details when a derived
  portal adapter would be safer
- Treating all state changes as `INIT_MAP` resends
- Adding more content data before clarifying which registries are authoritative

## Immediate Next Moves

If we adopt this strategy now, the next practical moves are:

1. Continue engine-side content coverage and readability work on the active
   `T-E*` tasks already in flight.
2. Make `packages/protocol` the explicit owner of bootstrap, overlay-delta,
   telemetry, and interaction contract evolution.
3. Add a small portal-side scene adapter layer if it does not already exist as
   a clearly isolated module.
4. Fix logic’s event bootstrap and missing event emissions before expanding
   more event-driven systems.
5. Prioritize logic unification work only where it stabilizes the scene
   contract or the portal UX.

## Epic Seed Set

The following epic tasks capture the recommended expansion order:

- `T-E121` — gameplay-ready terrain and overlay readability
- `T-E122` — exhaustive world content rendering coverage
- `T-E124` — scalable visual-pack and content-rendering architecture
- `T-E123` — engine visual QA and fixture lab
- `T-X019` — portal-engine scene contract hardening
- `T-L154` — logic as renderable truth

## Active Decomposition

The epic layer is now decomposed into implementation-ready child tasks with
wave ordering and fold-ins for existing active work:

- `T-E121` → `T-E125` through `T-E129`
- `T-E122` → existing `T-E102`, `T-E103`, `T-E105`, `T-E106` plus `T-E130`
  and `T-E131`
- `T-E123` → `T-E132`, `T-E133`, existing `T-E118`, plus `T-E134` and
  `T-E135`
- `T-E124` → `T-E136` through `T-E141`
- `T-X019` → `T-X020` through `T-X024`
- `T-L154` → `T-L155` through `T-L160`

## Final Recommendation

Proceed in parallel now.

The engine should move first on visual quality and content coverage. The
protocol layer should then absorb integration complexity so the engine and
portal can move independently. Logic should continue, but with a narrower
mission: stabilize determinism, emit the right events, unify runtime sources of
truth, and support the play-facing surfaces that are already worth building.
