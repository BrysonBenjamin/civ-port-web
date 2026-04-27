# ADR-010: Layered Unit Stacking — Slot System Design
**Date**: 2026-04-27
**Status**: Accepted
**Sprint**: 1.3 — Layered Unit Stacking

## Context

In classic 4X games, the most-debated mechanical question is how many units
can occupy the same tile simultaneously. Strict 1-Unit-Per-Tile (1UPT, as in
Civ5) causes AI traffic-jam pathfinding failures at scale. Unlimited stacking
(Civ1–4) trivialises tactical combat. Civilization VI's **slot system** is the
proven middle ground: a tile holds at most one unit per *functional layer*:

| Layer | Examples |
|-------|---------|
| MILITARY | Warrior, Archer, Knight |
| CIVILIAN | Settler, Builder |
| SUPPORT | Battering Ram, Medic |
| TRADE | Trade Route token, Spy (invisible) |

The engineering question is: **where does the slot state live in `GameState`?**

## Options Considered

### Option A — Embed UnitSlots directly in Tile

Add `slots: UnitSlots` to the `Tile` interface (alongside the existing
`unitIds: string[]`):

```typescript
interface Tile {
  // ...existing fields...
  readonly slots: {
    readonly military?: string;  // unit_id
    readonly civilian?: string;
    readonly support?: string;
    readonly trade?: string;
  };
}
```

**Arguments for:**
- O(1) slot lookup: `state.map["q,r"].slots.military`
- Single data structure for both rendering (unitIds) and logic (slots)

**Arguments against:**
- `Tile` in `@civ/types` is the type consumed by `generateMapBuffer()` in
  `@civ/math`. That function packs `q`, `r`, `terrainType`, and `visibility`
  into a `Float32Array` for the WebGPU renderer. Adding unit slot fields to
  `Tile` either pollutes the GPU buffer schema or requires careful exclusion
  logic. The buffer spec (ADR-005) is already under a v2 expansion — adding
  a third concern to `Tile` increases coordination cost.
- Two fields tracking the same units per tile (`unitIds` + `slots`) still
  exist — embedding `slots` in `Tile` does not reduce the cardinality of the
  problem, it just co-locates one copy.
- `Tile` mutations in action handlers would need to write four nullable fields
  per move, increasing the spread-copy surface area.

### Option B — Separate `unitSlots: Record<HexId, UnitSlots>` in GameState

Add a dedicated sparse lookup table at the top level of `GameState`:

```typescript
interface GameState {
  // ...existing fields...
  readonly unitSlots: Record<HexId, UnitSlots>;
}
```

**Arguments for:**
- `Tile` and the GPU buffer remain unchanged — the rendering path is
  completely insulated from unit stacking logic.
- Sparse representation: only hexes with at least one unit get an entry.
  An empty map at game start, growing only as units are placed.
- Clear separation of concerns: `Tile.unitIds: string[]` serves rendering
  and fog-of-war queries; `unitSlots` serves movement validation and
  stacking enforcement. Neither duplicates the other's job.
- The logic layer (`@civ/logic`) owns `unitSlots` entirely; the engine
  renderer (`@civ/engine`) never needs to read it.

**Arguments against:**
- Three representations of "what is at this hex":
    1. `unit.position` — canonical, per unit entity
    2. `Tile.unitIds` — flat denormalized list, for rendering/vision
    3. `unitSlots[hexId]` — layer-keyed index, for movement validation
  All three must be kept in sync by action `perform()` functions.
  A `perform()` that updates `unit.position` and `Tile.unitIds` but not
  `unitSlots` would produce an inconsistent state.

**Mitigation:** The inconsistency risk is the same as the existing
`unit.position` ↔ `Tile.unitIds` pair — already a design invariant upheld
by every action handler. Adding `unitSlots` to this contract is a linear,
not exponential, increase in maintenance cost.

## Decision

**Option B: `unitSlots: Record<HexId, UnitSlots>` added to `GameState`.**

### Rationale

The GPU buffer schema and `@civ/types.Tile` are frozen for Sprint 1.x.
Embedding slot data in `Tile` would require a coordinated change across
`@civ/math`, `@civ/types`, `@civ/engine`, and `@civ/logic` — a blast
radius we defer to ADR-005's v2 buffer expansion sprint.

`unitSlots` is a headless logic concern. The IPC protocol (`@civ/protocol`)
does not carry slot data to the engine — the engine renders units by
`Tile.unitIds` and position. Keeping slot tracking inside `@civ/logic`
respects the Trinity isolation boundary.

### Invariant (enforced by every `perform()` that touches unit positions)

```
For every HexId h:
  Object.values(state.unitSlots[h] ?? {}).sort()
  ===
  state.map[h].unitIds.sort()
```

Both sets contain the same unit IDs; `unitSlots` additionally encodes which
layer each unit occupies.

### UnitSlots shape

```typescript
interface UnitSlots {
  readonly military?: string;   // unit_id or undefined
  readonly civilian?: string;
  readonly support?: string;
  readonly trade?: string;
}
```

Empty slots are `undefined` (absent), not `null` or `""`. An all-undefined
`UnitSlots` object should not be created; remove the `unitSlots` entry for
a hex when all slots become vacant.

### Movement validation rule

A `MOVE_UNIT` command for unit `U` targeting hex `H` is **invalid** if
`state.unitSlots[H]?.[slotKey(U.unit_layer)]` is defined (non-undefined),
regardless of the occupying unit's owner. Friendly civilian + enemy military
on the same tile are permitted; two militaries are not, regardless of faction.

## Consequences

**Easier:**
- GPU buffer and `@civ/types` remain unchanged for Sprint 1.3
- `unitSlots` is trivially testable: build a fixture with known slot state,
  run validate, assert result
- Adding a new layer (e.g., `AIR`) requires only a new key in `UnitSlots`
  and a new `UnitLayer` variant — no schema migration in `Tile` or the buffer

**Harder:**
- Every action that moves or spawns units must update three fields:
  `unit.position`, `Tile.unitIds`, and `unitSlots`. Linting a helper function
  (`applyUnitMove`) that handles all three atomically is recommended for
  future actions (see logic-roadmap.md).
- `createInitialState()` in `apps/portal` must bootstrap `unitSlots` from
  the initial unit placements — currently missing, added in this sprint.
