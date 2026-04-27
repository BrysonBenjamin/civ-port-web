# ADR-011: Modifier Resolution Pipeline
**Date**: 2026-04-27
**Status**: Proposed

## Context

Every 4X mechanic ultimately reduces to the question: *what is entity X's
effective value of stat Y right now?* Technologies, policy cards, leader traits,
wonder bonuses, and terrain adjacency all want to alter the same base values
(city yields, unit strength, movement costs) without knowing about each other.

The existing `GameState.globalModifiers: Record<string, boolean | number>` is a
flat, unstructured flag store. It cannot express:

- **Scoped application** — a modifier that applies only to cities owned by
  Player 2, or only to WARRIOR units, or only to cities adjacent to a river.
- **Conditional activation** — a bonus that requires `population >= 5` or a
  specific tech to be unlocked.
- **Resolution ordering** — whether a +25% and a flat +3 stack before or after
  each other changes the final value by a non-trivial amount.

The naive alternative (embedding modifier logic in action handlers and system
files) violates ADR-002's registry pattern: every new mechanic would require
modifying stable, high-risk files.

The goal is a **data-driven Modifier engine**: mechanics authors describe
*what* a modifier does and *when* it applies as plain serializable data. The
engine computes derived stats at call time — pure, deterministic, and testable
without touching action or system logic.

---

## Decision

### 1. Modifier Structure

A `Modifier` is a pure-data record with three parts:

```
Modifier = {
  id,          // stable unique key (e.g. "tech:writing:campus_science")
  scope,       // which entities it applies to
  requirement, // (optional) dynamic condition that must be true at call time
  effect,      // what numeric change it produces on a named stat
}
```

No functions. No closures. Every field is a primitive or a discriminated-union
object literal. This makes Modifiers fully serializable (JSON-safe), replayable,
and safe for LLM generation.

---

### 2. State Placement

Active modifiers live in a **single flat pool on `GameState`**:

```typescript
GameState.activeModifiers: readonly ActiveModifier[]
```

Rationale for a global pool over entity-attached lists:

| Concern | Entity-attached | Global pool |
|---------|-----------------|-------------|
| State shape | Each entity grows a `modifierIds` array | One flat array, no entity changes |
| Serialization | IDs scattered across entities | Single array, trivially serializable |
| Cross-entity modifiers (e.g. "all cities") | Requires duplicating the entry | Single entry with broad scope |
| Replay correctness | ID generation must be synchronized | Pool is part of the state snapshot |

`GameState.globalModifiers` (the legacy flat flag store) is **deprecated in
favour of `activeModifiers`** but is not removed in this sprint to avoid
breaking existing consumers. New modifier logic must not write to
`globalModifiers`.

---

### 3. Scope Discriminated Union

Scope determines *which entities* a modifier is evaluated for:

```typescript
type ModifierScope =
  | { readonly kind: "ENTITY";               readonly entityId: string }
  | { readonly kind: "ALL_CITIES_OF_PLAYER"; readonly playerId: string }
  | { readonly kind: "ALL_UNITS_OF_TYPE";    readonly playerId: string; readonly typeId: string }
  | { readonly kind: "GLOBAL" }
```

The resolver filters `activeModifiers` to those whose `scope` matches the
entity being queried. `GLOBAL` matches every entity.

---

### 4. Requirement Discriminated Union

Requirements are evaluated at resolve time against the current `GameState`.
They are **purely optional** — a modifier with no requirement always applies.

```typescript
type Requirement =
  | { readonly type: "ALWAYS" }
  | { readonly type: "CITY_POPULATION_GTE";   readonly threshold: number }
  | { readonly type: "ENTITY_HAS_TAG";        readonly tag: string }
  | { readonly type: "ADJACENT_TO_TERRAIN";   readonly terrain: string }
  | { readonly type: "PLAYER_HAS_TECH";       readonly techId: string }
```

Additional requirement types can be appended to the union without changing the
resolver's call signature — the resolver falls through to `false` for unknown
types (fail-safe, not fail-open).

---

### 5. Effect Discriminated Union

Effects name the stat they modify and the operation to apply:

```typescript
type Effect =
  | { readonly type: "FLAT_ADD";      readonly stat: StatName; readonly amount: number }
  | { readonly type: "PERCENT_ADD";   readonly stat: StatName; readonly percent: number }
  | { readonly type: "SET_OVERRIDE";  readonly stat: StatName; readonly value: number }
```

`StatName` is a string type. Known stat names are exported as constants
(`STAT_SCIENCE`, `STAT_PRODUCTION`, etc.) for type safety at call sites.
Unknown stat names simply produce no effect, which is the correct fail-safe
for forward-compatibility with future stat names.

---

### 6. Resolution Order (Mathematically Sound)

Given a set of applicable, requirement-passing effects for stat `S`:

```
step 1  base       = caller-supplied base value (from blueprint / entity field)
step 2  flat_total = Σ amount  for all FLAT_ADD effects on S
step 3  pct_total  = Σ percent for all PERCENT_ADD effects on S   (additive stacking)
step 4  derived    = (base + flat_total) * (1 + pct_total / 100)
step 5  override   = SET_OVERRIDE value, if any (last one wins)
step 6  result     = floor(max(0, override ?? derived))
```

**Why additive percentage stacking (step 3) instead of compound?**
Compound stacking (`base * 1.25 * 1.25 = base * 1.5625`) produces runaway
scaling with multiple bonuses. Additive stacking (`base * 1.5`) is the Civ6
and XCOM industry standard; it is predictable, balanced, and linear.

**Why `floor` in step 6?**
Stat values that feed into integer-visible quantities (yield counts, strength
values) should never present as fractional. `floor` rather than `round`
prevents rounding bonuses — a +9% bonus on a base of 10 gives 10, not 11.

**Override semantics:**
`SET_OVERRIDE` is rare. It models hard caps ("movement can never exceed 5") or
forced values from a wonder effect. If multiple overrides exist for the same
stat, the last one in pool order wins — pool order is deterministic because
`activeModifiers` is an ordered array in the state snapshot.

---

### 7. Resolver API

The resolver is a **single pure function** with no side effects:

```typescript
function getDerivedStat(
  entityId: string,
  stat:     StatName,
  base:     number,
  state:    GameState,
): number
```

A **batch resolver** is also provided for multi-stat lookups:

```typescript
function getDerivedStats(
  entityId: string,
  bases:    Partial<Record<StatName, number>>,
  state:    GameState,
): Partial<Record<StatName, number>>
```

Both are pure functions — they read `state` but never mutate it. They may be
called from action `validate()` / `perform()` functions, from system files, and
from the portal's UI layer without risk.

---

### 8. Conflict and Overlap Rules

| Scenario | Rule |
|----------|------|
| Two `FLAT_ADD` modifiers on the same stat | Sum both (both apply) |
| Two `PERCENT_ADD` modifiers on the same stat | Sum percents before multiplying (additive, not compound) |
| Two `SET_OVERRIDE` modifiers on the same stat | Last entry in `activeModifiers` array wins |
| `FLAT_ADD` + `PERCENT_ADD` on the same stat | Flat is added to base first, then percent is applied (step order above) |
| A modifier whose requirement is not satisfied | Excluded entirely — as if it does not exist |
| A modifier with an unknown `effect.type` | Ignored (future-proof, not an error) |
| A modifier with an unknown `requirement.type` | Treated as **not satisfied** (fail-safe) |

---

## Consequences

**Easier:**
- New game mechanics (techs, policies, wonders) are **pure data additions** —
  no action or system code needs to change.
- The resolver is trivially unit-testable with fixture states.
- Modifiers are fully serializable: the game log and network sync work without
  special handling.
- LLM-generated mechanic JSON can be validated against the discriminated union
  shapes before being ingested into the engine.

**Harder:**
- Callers must supply the `base` value; the resolver does not know how to read
  base stats from arbitrary entity shapes. Adapters (e.g. `getCityBaseStat()`)
  must be written per entity type.
- `activeModifiers` grows linearly with the number of active mechanics. At
  very large counts (thousands of modifiers from mods), a scoped pre-index
  may be needed — tracked as a future optimization path.
- `SET_OVERRIDE` with "last wins" semantics requires care if two systems try
  to hard-cap the same stat differently. Callers must be aware of pool order.

## Files Affected

| File | Change |
|------|--------|
| `packages/logic/src/types.ts` | Add `activeModifiers: readonly ActiveModifier[]` to `GameState` |
| `packages/logic/src/modifiers/types.ts` | New: `StatName`, `Effect`, `Requirement`, `ModifierScope`, `ActiveModifier` |
| `packages/logic/src/modifiers/resolver.ts` | New: `getDerivedStat`, `getDerivedStats`, `checkRequirement` |
| `packages/logic/src/modifiers/index.ts` | Update scaffold to re-export from `types.ts` and `resolver.ts` |
| `packages/logic/tests/modifiers.test.ts` | New: Vitest suite for flat add, percent add, conditional requirement |
