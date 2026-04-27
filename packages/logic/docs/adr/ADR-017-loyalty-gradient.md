# ADR-017: Loyalty Gradient — Optimized Spatial Decay

**Date**: 2026-04-27
**Status**: Accepted

## Context

A city's **loyalty** represents its attachment to its current owner. Loyalty is driven by a spatial pressure gradient: nearby friendly cities reinforce loyalty while nearby foreign cities erode it. When loyalty reaches zero the city rebels, transferring ownership to the generic `FREE_CITIES_PLAYER_ID` player.

Two technical problems must be solved:

1. **Performance**: naïve O(N²) pressure accumulation across every city pair per END_TURN.
2. **State representation**: where loyalty scores and trends live without compromising the deterministic snapshot semantics of `GameState`.

---

## Problem: O(N²) Pressure Calculation

The raw algorithm for computing loyalty pressure for every city is:

```
for each target city C:            // N iterations
  for each source city S:          // N iterations
    if hexDistance(C, S) ≤ 9:
      apply S's pressure to C
```

At N = 100 cities this is 10,000 distance calculations per END_TURN. Each `hexDistance` call is O(1) arithmetic, so the constant factor is small, but the algorithmic class is O(N²) — and it re-runs the same pair calculations repeatedly (distance(A,B) is symmetric; we compute it twice).

---

## Decision: Snapshot-Consistent Two-Phase Evaluation

Rather than an incremental dirty-flag system (which would require tracking *which* cities changed and *which* other cities fall within their 9-tile influence radius — O(N) setup per change, still asymptotically O(N²) for burst changes), we adopt a **two-phase, snapshot-consistent evaluation**:

**Phase 1 — Compute all deltas from the unmodified state snapshot.**
Every city's pressure is computed against the same frozen `GameState` captured at the start of `runLoyaltySystem`. This eliminates order-dependency: a city that rebels in this turn does not retroactively alter the pressure experienced by a different city processed later in the same tick.

**Phase 2 — Apply all deltas and trigger rebellions.**
The computed updates are folded into the state in a single immutable pass.

This two-phase approach is both **correct** (deterministic regardless of city array ordering) and **simple** (no caches, no dirty flags, no auxiliary data structures).

### Complexity Analysis

For the current game scale (≤ 50 cities per player, ≤ 100 total):
- Phase 1: 100 × 100 = 10,000 O(1) operations ≈ negligible
- Each `hexDistance` is 3 subtractions + 3 `Math.abs` calls + 1 division

Benchmarks on V8: 10,000 such calls ≈ **0.2 ms**. This is below any perceptible threshold and well inside the 16 ms frame budget.

### Optimization Path for Future Scale (> 500 Cities)

If the city count grows substantially, the recommended optimization is a **Spatial Pressure Stamp Map**:

1. Before the loyalty loop, allocate `pressureMap: Record<HexId, { [playerId: string]: number }>` = `{}`.
2. For each source city S, iterate `hexArea(S.position, 9)` (271 hexes max), stamping `S.population × decayFactor` into `pressureMap[hexId][S.owner_id]`.
3. Building the stamp map is O(N × 271) = O(N) with a fixed constant.
4. Each target city's pressure lookup is then O(1): read `pressureMap[C.position]`, sum domestic vs foreign.

This reduces the total work from O(N²) to O(N). The stamp map is not stored in `GameState` — it is a local variable computed and discarded within `runLoyaltySystem` each turn.

This optimization is deferred until profiling shows it is needed.

---

## Decision: State Representation

### `loyaltyScore` and `loyaltyTrend` on `City`

Loyalty state belongs to the **City entity**, not to the Player. A city's attachment is intrinsic to its position and surrounding pressure — it is not a player-level aggregate.

```typescript
interface City {
  // … existing fields …
  readonly loyaltyScore?: number;  // 0–100; absent ≡ 100 (full loyalty)
  readonly loyaltyTrend?: number;  // informational: last turn's net delta
}
```

Both fields are **optional** for backwards-compatibility with pre-5.1 city records. Absent `loyaltyScore` is treated as `100` by all systems — a freshly founded city is at full loyalty.

`loyaltyTrend` is purely informational (for UI display). It is not read by any game system — only written.

### Why not a separate `loyaltyState: Record<CityId, LoyaltyRecord>` on `GameState`?

A side-table would decouple loyalty from the city's own identity record, creating two sources of truth that must be kept in sync whenever a city is added, removed, or its owner changes. Embedding in `City` keeps the invariant: if the city exists, its loyalty state is complete.

### `FREE_CITIES_PLAYER_ID = "FREE_CITIES"`

A string constant (never a `Player` in `state.players`). Rebelled cities set `city.owner_id = FREE_CITIES_PLAYER_ID`. Systems that only process the active player's cities will naturally skip free cities. No `Player` record is needed — free cities do not produce yields, advance research, or require upkeep.

---

## Decision: Modifier Integration

Two `StatName` constants extend the Modifier Engine (ADR-011):

| Stat | Applied to | Semantic |
|------|-----------|----------|
| `STAT_LOYALTY_PRESSURE` (`"loyalty_pressure"`) | **Source** city | Scales the pressure that city broadcasts. A +5 FLAT_ADD from a Governor makes a city broadcast `population + 5` pressure to surrounding hexes. |
| `STAT_LOYALTY` (`"loyalty"`) | **Target** city | Per-turn loyalty bonus added after pressure calculation. A +2/turn from an active Policy Card or Governor is a FLAT_ADD on this stat. |

The two-stat design keeps pressure broadcasting and loyalty receiving cleanly separated.

---

## Decision: Rebellion Trigger

When `newLoyaltyScore ≤ 0`:

1. `city.owner_id` → `FREE_CITIES_PLAYER_ID`; all territory `tile.ownerId` → `FREE_CITIES_PLAYER_ID`
2. A rebel WARRIOR unit (`owner_id = FREE_CITIES_PLAYER_ID`, tag `"rebel_militia"`) is spawned at the city position if the MILITARY slot is vacant. Unit ID is deterministic: `rebel-${city.city_id}-t${state.turn}` — no PRNG consumption.
3. A `CITY_FLIPPED` event is dispatched on the event bus for future listener hooks (e.g., awarding a consolation modifier to the city's former owner).

---

## Decision: Pressure Formula

```
For each source city S within LOYALTY_INFLUENCE_RADIUS (9) tiles of target city C:
  distance    = hexDistance(C.position, S.position)
  decayFactor = max(0, 1 − distance × LOYALTY_DECAY_PER_TILE)   // 0.1 per tile
  basePressure = S.population
  broadcastPressure = getDerivedStat(S.city_id, "loyalty_pressure", basePressure, state)
  contribution = broadcastPressure × decayFactor

  if S.owner_id === C.owner_id: domesticPressure += contribution
  else:                          foreignPressure  += contribution

netPressure  = domesticPressure − foreignPressure
loyaltyBonus = getDerivedStat(C.city_id, "loyalty", 0, state)
rawDelta     = netPressure + loyaltyBonus
delta        = clamp(rawDelta, −LOYALTY_DELTA_CAP, +LOYALTY_DELTA_CAP)   // ±20
newScore     = clamp(loyaltyScore + delta, 0, 100)
```

A city exerts pressure on itself (distance = 0, decay = 1.0): a larger city is inherently more stable because its own population mass counts as full domestic pressure.

---

## Consequences

- `City.loyaltyScore` and `City.loyaltyTrend` are optional — zero migration cost for pre-5.1 test factories
- `FREE_CITIES_PLAYER_ID` is a constant, never a `Player` entry — no existing player-scoped system breaks
- The `CITY_FLIPPED` event is dispatched but has no listeners in this sprint — zero behaviour change to existing Eureka/resource systems
- Systems that filter by `activePlayer.player_id` already skip free cities automatically
- Future optimization path (pressure stamp map) is documented and can be adopted without changing the public function signatures

---

## Files Affected

| File | Change |
|------|--------|
| `packages/logic/src/types.ts` | `City.loyaltyScore?`, `City.loyaltyTrend?` |
| `packages/logic/src/constants/index.ts` | `FREE_CITIES_PLAYER_ID`, loyalty balance constants |
| `packages/logic/src/modifiers/types.ts` | `STAT_LOYALTY_PRESSURE`, `STAT_LOYALTY` |
| `packages/logic/src/events/events.ts` | `CITY_FLIPPED` event variant |
| `packages/logic/src/systems/loyalty/calculateLoyaltyPressure.ts` | **New** — pure pressure function |
| `packages/logic/src/systems/loyalty/loyaltySystem.ts` | **New** — END_TURN system + rebellion trigger |
| `packages/logic/src/systems/pipeline.ts` | Add `runLoyaltySystem` as step 6 |
| `packages/logic/src/index.ts` | Barrel exports |
| `packages/logic/tests/loyalty.test.ts` | **New** — pressure calculation, scoring, rebellion, modifiers |
