# ADR-009: Adjacency Yield Caching vs. Just-In-Time Calculation
**Date**: 2026-04-27
**Status**: Accepted
**Sprint**: 1.2 — The Recursive Adjacency Solver

## Context

District yields in Civ-Vibe are not static values stored on the district entity.
They are *derived* from the district's spatial neighbourhood at runtime:
a Campus adjacent to two Mountains receives different science output than a
Campus surrounded by ocean tiles. This creates a design question:

**Should `@civ/logic` pre-calculate and cache adjacency yields in the state
delta, or resolve them functionally on-the-fly when queried?**

### Option A — Pre-calculate and Cache in State

On `PLACE_DISTRICT` and `END_TURN`, run the adjacency solver for every affected
district and store the result in `GameState`. Example shape:

```typescript
interface District {
  // ...existing fields...
  readonly cachedYields: YieldMap;  // ← computed and stored
}
```

**Arguments for:**
- O(1) yield lookup at query time (UI, AI evaluation)
- `END_TURN` production system reads `district.cachedYields` directly

**Arguments against:**
- Any change that alters a neighbour (tile improvement, new district placed,
  feature added by a modifier) must invalidate and recompute caches for all
  adjacent districts — O(d) writes to state per mutation
- State contains derived data: two sources of truth (map features + cached
  yields). A bug that lets these diverge is silent and determinism-breaking
- Replay: when replaying a command sequence, every `PLACE_DISTRICT` command
  also triggers a neighbourhood rescan, adding non-trivial compute to what
  should be a pure, fast state reconstruction
- Caches must be initialised on `FOUND_CITY`/`createInitialState` even when
  no districts yet exist — schema complexity with zero benefit

### Option B — Just-In-Time (JIT) Functional Resolution

Keep `GameState` free of derived yield data. Provide a pure solver function:

```typescript
function resolveDistrictYield(
  districtId: string,
  state: GameState,
  dictionary: AdjacencyDictionary
): YieldMap
```

Callers (production system, UI portal, AI eval) invoke the solver when they
need yield data.

**Arguments for:**
- `GameState` stays minimal — only source-of-truth data
- No cache invalidation logic needed
- The solver is a pure function: same `(state, districtId, dictionary)` inputs
  always produce the same output — trivially testable, replays cheaply
- The WebGPU engine handles all rendering; `@civ/logic` is a headless state
  machine and does not need to proactively push yield data anywhere
- Adding new adjacency rules requires only a new entry in `AdjacencyDictionary`
  — no migration of cached fields in existing saves

**Arguments against:**
- The solver reruns neighbourhood checks on every call. For N districts and
  M neighbours each, worst-case `O(N × M)` per `END_TURN` production pass.
  On a 64×64 map with ~100 districts at M=6 neighbours, this is ~600
  comparisons — negligible.

### Decision Criteria

| Factor | Option A (Cache) | Option B (JIT) |
|--------|-----------------|----------------|
| State integrity | Two sources of truth | Single source of truth |
| Determinism risk | Cache divergence possible | None |
| Mutability pressure | High (every adjacent change) | Zero |
| Replay performance | Cache rebuilds on every command | Pure, no overhead |
| Scalability | O(d) writes per mutation | O(d) reads per query |
| Test complexity | Must mock cache init | Test with inline fixtures |

## Decision

Use **Option B: Just-In-Time functional resolution**.

`resolveDistrictYield(districtId, state, dictionary)` is a pure function
living in `systems/economy/adjacency.ts`. It reads from `GameState` but never
writes to it.

`GameState.districts` stores only identity (`district_id`, `city_id`, `type`,
`hex_id`) — no yield caches.

### Integration points

- **`runProductionSystem`** — when accumulating end-of-turn yields, call
  `resolveDistrictYield` for each district owned by the active player and
  add results to the treasury (future work: once district yields are wired
  into the production pipeline).
- **Portal UI** — queries `resolveDistrictYield` from `useGameStore` when
  rendering the city yield panel. Because the solver is a pure function, it
  can be called from any Zustand selector without side effects.
- **AI evaluation** — the AI may call the solver to score potential district
  placements during planning. JIT is ideal here: no state mutation, call as
  many times as needed.

### Cache promotion path

If profiling shows that yield recalculation during `END_TURN` is a bottleneck
(expected only at city counts >> 50), promote to a **lazy memo** inside the
production system: compute once per `END_TURN` sweep and discard. This keeps
the `GameState` shape unchanged — the memo lives only in the system function's
local scope.

## Consequences

**Easier:**
- The adjacency solver is testable with a three-line inline state fixture
- Adding a new district type's rules requires only a new entry in
  `DEFAULT_ADJACENCY_DICTIONARY` — no schema migration
- The `@civ/logic` package remains a pure input → output function with no
  internal mutable state

**Harder:**
- The production system must be updated to call the solver when accumulating
  district yields (currently only tallies tile yields). This is a known
  follow-up item (see `packages/logic/docs/logic-roadmap.md`).
- The portal must pass the `AdjacencyDictionary` when querying yields, or
  use a well-known default export (`DEFAULT_ADJACENCY_DICTIONARY`).
