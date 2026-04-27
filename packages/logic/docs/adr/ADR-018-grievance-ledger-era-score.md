# ADR-018: Grievance Ledger & Era Score
**Date**: 2026-04-27
**Status**: Accepted
**Scope**: `packages/logic`

---

## Context

Civilization-style 4X games track two interrelated forms of inter-player history:

1. **Grievances** — a numeric "how wronged I feel by you" counter. A surprise war declaration should make the victim *remember* it for several turns, dampening diplomatic options and potentially enabling alliance mechanics with third parties. Grievances are asymmetric (A can hold more against B than B holds against A) and decay to zero over time.

2. **Era Score** — a per-player accumulator rewarding historically significant actions (meeting a new civilization, clearing a barbarian camp, building a unique unit). When accumulated score crosses a threshold the player advances to the next era, unlocking a "Golden Age" bonus tier.

The problem is threefold:

- **Where does relational state live?** GameState already has a flat `players` array. Injecting an `N×N` matrix at the top level (`GameState.grievances`) bloats the state shape and spreads the concern far from the player who holds it.
- **How do we avoid god-object mutation?** Both grievances and era score are player-centric fields. They should live on `Player`, following the established pattern for `diplomaticRelations`, `resourceLedger`, etc.
- **How do we trigger era score without coupling actions to the score system?** Every action handler that can award score (DECLARE_WAR, FOUND_CITY, clear camp…) would need to import and call the era system — creating a fan-in dependency and making the list impossible to enumerate at a glance.

---

## Decision

### 1. Grievance Ledger on Player

Grievances are stored on the **victim** (the player who was wronged), not the aggressor:

```typescript
// Player (types.ts)
readonly grievances?: Record<string, number>;  // key = aggressorPlayerId, value = grievance points
```

- Absent ≡ `{}` (zero grievances, no overhead for pre-5.2 fixtures).
- Only the active player's grievances are processed per END_TURN tick (consistent with all other systems).
- Max grievance value is not capped — the ledger is strictly additive from events, decay-only from the system.

**Why on the victim, not the aggressor?**
The player who was wronged is the one with restricted options (no alliance, decreased favour). Reading "what grievances does player P hold?" is a single lookup on `players[P].grievances` rather than a scan across all players.

### 2. Event Bus Integration (mirrors Eureka pattern)

DECLARE_WAR dispatches a `WAR_DECLARED` event. A registered bus listener in `grievanceSystem.ts` applies the grievances:

```
DeclareWarAction.perform() → dispatch(WAR_DECLARED, state)
                           → grievanceListener → updates victim.grievances on state
```

This mirrors exactly how `CITY_FOUNDED` dispatches and `eurekaListener` checks it — no action handler imports the grievance system directly.

### 3. Era Score via HistoricMomentBlueprint

Era score is awarded through static `HistoricMomentBlueprint` records:

```typescript
interface HistoricMomentBlueprint {
  readonly id:           string;
  readonly name:         string;
  readonly triggerEvent: GameEvent["type"];
  readonly condition?:   (event: GameEvent, state: GameState) => boolean;
  readonly eraScore:     number;
  readonly repeatable:   boolean; // false = once per player (like Eurekas); true = every occurrence
}
```

`eraScoreListener.ts` registers one bus listener per blueprint event type. On fire:
1. If `repeatable: false` — check `player.historicMoments` for the blueprint ID; skip if already present.
2. Award `eraScore` to `player.eraScore`.
3. If `repeatable: false` — append the blueprint ID to `player.historicMoments`.

### 4. Player fields (all optional for backwards-compatibility)

```typescript
readonly grievances?:       Record<string, number>;  // key = aggressorPlayerId
readonly eraScore?:         number;                  // accumulated era score
readonly currentEra?:       number;                  // 0 = Ancient, 1 = Classical, …
readonly historicMoments?:  readonly string[];        // blueprint IDs already awarded
```

### 5. END_TURN pipeline step (position 7)

`runGrievanceDecaySystem` is appended to `SYSTEM_PIPELINE` after the loyalty step:

- Iterates active player's `grievances` map.
- Reduces each value by `GRIEVANCE_DECAY_PER_TURN`.
- Removes entries that decay to ≤ 0 (no phantom keys).
- Era advancement check: if `player.eraScore >= ERA_THRESHOLDS[currentEra].golden`, advance `currentEra`.

### 6. Constants

```typescript
GRIEVANCE_DECAY_PER_TURN = 10      // per END_TURN tick
SURPRISE_WAR_GRIEVANCES  = 150     // victim receives on surprise declaration
FORMAL_WAR_GRIEVANCES    = 25      // victim receives on formal declaration
ERA_THRESHOLDS: Record<number, { normal: number; golden: number }>
//  0 (Ancient):    { normal: 8,  golden: 13 }
//  1 (Classical):  { normal: 12, golden: 19 }
//  2 (Medieval):   { normal: 16, golden: 25 }
//  3 (Renaissance):{ normal: 20, golden: 31 }
//  4 (Industrial): { normal: 26, golden: 40 }
//  5 (Modern):     { normal: 30, golden: 47 }
//  6 (Information):{ normal: 34, golden: 54 }
```

---

## Consequences

**Positive**
- Zero-migration cost: all new Player fields are optional; pre-5.2 test fixtures pass without change.
- Separation of concerns: `DeclareWarAction` knows nothing about grievances; the event bus wires it transparently.
- Blueprint-driven: adding a new historic moment is a one-line addition to `HISTORIC_MOMENT_BLUEPRINTS` — no action handler changes required.
- Deterministic: no randomness introduced; grievance amounts and era thresholds are all constants.

**Negative / Trade-offs**
- The grievances map is on the victim, so "how aggressive has Player A been?" requires a full scan of all `player.grievances` maps — acceptable at ≤ 8 players.
- Era advancement happens inside `runGrievanceDecaySystem` (combined system) for simplicity; could be split into its own `runEraProgressionSystem` if it grows complex.
- `ERA_THRESHOLDS` is a static constant (not in GameState), so era threshold difficulty cannot vary per game — a future ADR can migrate it.
