# ADR-015: Zone of Control — Dynamic Algorithmic Check Strategy

**Date**: 2026-04-27
**Status**: Accepted

## Context

A unit exercises **Zone of Control (ZoC)** over the six hexes adjacent to it. In Civ6, entering an enemy unit's ZoC hex expends all of the moving unit's remaining movement points — the unit can enter but cannot move further that turn.

Sprint 4.1 requires implementing ZoC alongside a full A\* pathfinding replacement for the `MOVE` action handler, which currently only validates single-step adjacency (`isAdjacent`) and has no pathfinding or ZoC logic.

Two design options were considered.

---

## Option A: ZoC Aura Modifiers (END_TURN Pre-computation)

Each turn, a new system pass (`runZoCSystem`) would scan every enemy unit and emit `ActiveModifier` entries tagged by hex ID into `state.activeModifiers`. The move validator would then consult those modifiers.

**Pros:**
- ZoC state is visible as plain data in `GameState` (debuggable, serializable)
- Re-uses the existing modifier engine (ADR-011)

**Cons:**
- ZoC must be recomputed whenever a unit moves mid-turn; stale modifiers would produce incorrect results
- Requires adding either a new modifier subtype keyed by `HexId` or a separate `zocTiles: Set<HexId>` field to `GameState` — new state shape for a derived value
- Adds a full extra system pass even on turns where no enemy units exist
- Fundamentally a **cache** of a pure function — cache invalidation is the entire problem

### Why Rejected

ZoC is a *derived* fact: it depends entirely on current enemy unit positions, which change with every `MOVE` command processed mid-turn. A pre-computed representation is always one move behind unless it is recomputed after every command — at which point it is no longer an END_TURN system, it is inline logic. Option A trades simplicity for a correctness hazard.

---

## Option B: Dynamic Algorithmic Check in A\* (Chosen)

A pure helper function `isHexUnderZoC(hexId, movingUnit, state): boolean` checks, at path-expansion time, whether any enemy unit occupies a hex adjacent to `hexId`. This check is embedded directly inside the A\* pathfinding loop in `utils/pathfinding.ts`.

**Pros:**
- Always correct — reads live unit positions from `state.units`
- Zero new `GameState` fields; no cache invalidation required
- Pure function: `(hexId, unit, state) => boolean` — fully testable in isolation
- Consistent with the functional, no-side-effects architecture (ADR-001)
- Negligible performance cost on a ≤100×100 hex map (enemy unit count is small)

**Cons:**
- ZoC is not directly observable in `GameState` (no field to inspect in a debugger)
- Must be re-implemented if a non-A\* path query is ever needed (unlikely given the game scale)

---

## Decision

**Implement Option B.** ZoC is a pure derived property of unit positions; it belongs in the pathfinding algorithm, not in persisted state. No new `GameState` fields are introduced.

---

## Implementation Design

### `utils/pathfinding.ts` — A\* with Strict Movement

The pathfinding function signature:

```typescript
export interface PathfindingResult {
  readonly path:             readonly HexId[];   // includes start hex; empty if unreachable
  readonly movementSpent:    number;             // total MP consumed along chosen path
  readonly endsInZoC:        boolean;            // true if final hex is under enemy ZoC
}

export function findPath(
  unit:     Unit,
  target:   HexId,
  state:    GameState,
): PathfindingResult
```

#### Open/Closed Set Representation

- **Open set**: plain sorted array of `PathNode` objects, kept ordered by `f = g + h` (g = MP spent so far, h = hex distance heuristic). Lexicographic tie-breaking on `hexId` string ensures determinism.
- **Closed set**: `Record<HexId, true>` — constant-time membership check, no `Set` or `Map` (avoids non-deterministic iteration order).
- **Best-g tracking**: `Record<HexId, number>` maps each visited hex to the lowest MP cost seen so far; a node is skipped if a cheaper path to the same hex was already found.

```typescript
interface PathNode {
  hexId:           HexId;
  g:               number;   // MP spent reaching this hex
  h:               number;   // heuristic: hexDistance to target
  remainingMP:     number;   // unit's MP left after entering this hex
  parent:          HexId | null;
}
```

#### Terrain Movement Cost Resolution

Per-hex movement cost is resolved in three ordered layers:

1. **Base cost**: `TERRAIN_MOVE_COST[tile.feature] ?? 1`
2. **Unit tag overrides**: tag `double_movement_on_water` halves ocean cost; tag `ignores_forest_penalty` sets woods/rainforest cost to 1
3. **Modifier engine**: `getDerivedStat(unit.unit_id, "terrain_move_cost", baseCost, state)` applies any tech-unlocked modifier (e.g., a future road improvement that reduces costs)

#### Strict Movement Enforcement

A node is **not expanded** if `moveCost > node.remainingMP`. This strictly prevents a unit from entering a hex it lacks the MP to enter — even if it is the final destination. The move action handler will reject the command if `path` is empty.

#### ZoC Integration

```typescript
function isHexUnderZoC(hexId: HexId, movingUnit: Unit, state: GameState): boolean {
  const neighbours = hexNeighbours(hexId);
  return neighbours.some((nId) => {
    const occupants = state.unitSlots[nId];
    if (!occupants) return false;
    return Object.values(occupants).some((uid) => {
      const u = state.units.find((x) => x.unit_id === uid);
      return u !== undefined && u.owner_id !== movingUnit.owner_id;
    });
  });
}
```

When expanding node `n` to neighbour `next`:
- Compute `moveCost` for `next`
- If `moveCost > n.remainingMP` → skip (strict movement)
- Otherwise enter the hex; new `remainingMP = n.remainingMP - moveCost`
- If `isHexUnderZoC(next.hexId, unit, state)` → set `remainingMP = 0` on the resulting node (the unit can enter the ZoC hex but has no MP left)

ZoC does **not** prevent entry — it only zeroes remaining MP after entry.

### `actions/handlers/move.ts` — Rewrite

The existing handler validates single-step adjacency. The rewritten handler:

1. Calls `findPath(unit, target, state)` from `utils/pathfinding.ts`
2. Returns `{ valid: false, reason: "..." }` if `path.length === 0` (unreachable, insufficient MP, or impassable terrain)
3. On success, updates `unit.movement_remaining` to `unit.movement_remaining - movementSpent`, updates `unit.position`, updates `map[oldPos].unitIds`, `map[newPos].unitIds`, `unitSlots`, and appends a log entry

---

## Consequences

- `utils/pathfinding.ts` is a new pure-function module with no imports from `actions/` or `systems/`
- `actions/handlers/move.ts` imports from `utils/pathfinding.ts` — no circular dependency risk
- `isHexUnderZoC` is exported from `utils/pathfinding.ts` for direct unit testing
- Future movement-affecting techs (roads, etc.) integrate via the existing modifier engine — no pathfinding changes required
- Single-step adjacency moves remain valid; A\* returns a one-hex path in O(1)
- `Math.random()` is never called; all tie-breaking is lexicographic on `HexId` strings

---

## Files Affected

| File | Change |
|------|--------|
| `packages/logic/src/utils/pathfinding.ts` | **New** — A\*, `isHexUnderZoC`, `findPath` |
| `packages/logic/src/actions/handlers/move.ts` | **Rewrite** — delegate to `findPath` |
| `packages/logic/tests/pathfinding.test.ts` | **New** — strict movement, ZoC drain, PRNG non-mutation |
| `packages/logic/src/index.ts` | Export `findPath`, `isHexUnderZoC`, `PathfindingResult` |
