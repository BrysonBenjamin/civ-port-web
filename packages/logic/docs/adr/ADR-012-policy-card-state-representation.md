# ADR-012: Government Frames & Policy Card State Representation
**Date**: 2026-04-27
**Status**: Accepted

## Context

The Government / Policy Card system is the primary mechanism for empire-wide
modifier delivery in sprint 2.2. A **Government Frame** defines typed slots
(MILITARY, ECONOMIC, DIPLOMATIC, WILDCARD). A **Policy Card** is a data
blueprint that occupies one slot and carries one or more `ActiveModifier`
effects that must be applied empire-wide.

The central question this ADR answers is:

> *How should slotted cards be represented in the global immutable state so
> that empire-wide stat recalculations are always correct, always instant, and
> never duplicate blueprint data?*

Three candidate strategies were evaluated:

---

### Option A — Card IDs on Player + Imperative Modifier Injection ✅ *chosen*

```
Player.activeGovernment.slottedCards = [{ slot, cardId }, ...]
GameState.activeModifiers  ← mount/unmount on SWAP_POLICIES
```

On `SWAP_POLICIES`:
1. Remove all `activeModifiers` whose ID starts with `policy:${playerId}:`.
2. For each newly slotted card, create `ActiveModifier` entries and append to
   the pool.

---

### Option B — Card IDs on Player + JIT Resolver Traversal

```
Player.activeGovernment.slottedCards = [{ slot, cardId }, ...]
resolver.ts also traverses player.slottedCards on every call
```

The resolver learns about policy cards explicitly; no mount/unmount work.

---

### Option C — Modifier IDs Injected Directly (no card list on Player)

```
GameState.activeModifiers ← only record of what is slotted
```

No card ID list on player state; card identity is inferred from modifier ID
prefixes.

---

## Decision

**Option A: Card IDs on Player + Imperative Modifier Injection.**

### Rationale

| Concern | Option A | Option B | Option C |
|---------|----------|----------|----------|
| Resolver complexity | None — one flat pool | Resolver must know about cards | None |
| State duplication | None — blueprints are static constants | None | None |
| Auditable current policy | ✅ `slottedCards` is readable | ✅ same | ❌ must parse modifier IDs |
| UI / save-game display | ✅ direct card ID list | ✅ same | ❌ lossy |
| Future tech/wonder parity | ✅ same pattern for all sources | Diverges from ADR-011 pool | ✅ same |
| Mount/unmount invariant | Handler must maintain | None | Handler must maintain |

Option B was rejected because it couples `resolver.ts` to the specific concept
of policy cards. Every future modifier source (technologies, wonders, leader
traits) would require a matching resolver branch, making the resolver a growing
switch statement — the same anti-pattern ADR-002 eliminated from the command
router.

Option C was rejected because it destroys the clean separation between "which
card is slotted" (player intent, needed for UI and undo) and "which modifiers
are active" (computed consequence). The player state would be opaque to any
system that needs to display the active policy configuration.

Option A preserves the single-source resolver from ADR-011, keeps player state
human-readable, and aligns with how technologies and wonders will later inject
modifiers: they all write to the same `activeModifiers` pool.

---

## Data Structures

### `SlottedCard` and `ActiveGovernment` (on Player)

```typescript
interface SlottedCard {
  readonly slot:   SlotType;   // physical slot the card occupies
  readonly cardId: string;     // reference to PolicyCard blueprint
}

interface ActiveGovernment {
  readonly frameId:      string;               // reference to GovernmentFrame blueprint
  readonly slottedCards: readonly SlottedCard[];
}
```

Added to `Player`:
```typescript
unlockedCards:    readonly string[];          // card IDs the player may slot
activeGovernment: ActiveGovernment | null;    // null before first government chosen
```

### `PolicyCardModifier` (blueprint-level scope template)

Policy card effects are stored as scope-templated modifier specs. The scope
template is resolved against the slotting player's ID at mount time:

```typescript
type PolicyScopeTemplate = "ALL_PLAYER_CITIES" | "ALL_PLAYER_UNITS";

interface PolicyCardModifier {
  readonly scope:  PolicyScopeTemplate;
  readonly effect: Effect;                    // from modifiers/types.ts
}

interface PolicyCard {
  readonly card_id:   string;
  readonly name:      string;
  readonly slot_type: SlotType;              // which slot accepts this card
  readonly modifiers: readonly PolicyCardModifier[];
}
```

### Modifier ID Convention

Mounted policy modifiers follow the stable ID scheme:

```
policy:${playerId}:${cardId}:${effectIndex}
```

This prefix convention lets `SWAP_POLICIES.perform()` remove all of a player's
policy modifiers in a single `filter()` pass — no secondary index required.

### Slot Compatibility Rule

```
isSlotCompatible(slot, cardSlotType) = (slot === cardSlotType) || (slot === "WILDCARD")
```

A WILDCARD slot accepts any card type. A card cannot be placed in a non-matching
non-wildcard slot.

---

## `SWAP_POLICIES` Invariant

After `perform()` returns, the following must hold for every player `P`:

> Every `ActiveModifier` with ID prefix `policy:${P.player_id}:` corresponds to
> exactly one effect of exactly one card in `P.activeGovernment.slottedCards`.

This invariant is maintained by the handler atomically replacing the full slot
configuration (not a diff). The command carries the **complete new configuration**,
not a set of individual moves, preventing partial-state corruption.

---

## Consequences

**Easier:**
- `getDerivedStat` is unchanged — it reads one flat pool with no special cases.
- Technologies, wonders, and leader traits use the same injection pattern.
- Card swap undo is a clean state snapshot rollback.
- The UI reads `player.activeGovernment.slottedCards` directly with no resolver
  call needed for display.

**Harder:**
- `SWAP_POLICIES.perform()` must atomically remove old and add new modifiers.
  A bug that only removes (or only adds) would corrupt the invariant silently.
  Tests must assert both the `slottedCards` array and the `activeModifiers` pool.
- `Player.unlockedCards` is a placeholder array for this sprint. The actual
  tech-tree unlock path is tracked as a future backlog item.

## Files Affected

| File | Change |
|------|--------|
| `packages/logic/src/modifiers/types.ts` | Add `ALL_UNITS_OF_PLAYER` to `ModifierScope`; add `PolicyScopeTemplate`, `PolicyCardModifier` |
| `packages/logic/src/types/government.ts` | New: `SlotType`, `GovernmentFrame`, `PolicyCard`, `SlottedCard`, `ActiveGovernment`, blueprint dictionaries |
| `packages/logic/src/types.ts` | Add `unlockedCards`, `activeGovernment` to `Player`; add `activeModifiers` to `GameState`; add `SwapPoliciesCommand` |
| `packages/logic/src/actions/handlers/swapPolicies.ts` | New: `SWAP_POLICIES` action handler |
| `packages/logic/src/actions/registry.ts` | Register `SwapPoliciesAction` |
| `packages/logic/tests/swapPolicies.test.ts` | New: failure + success path tests |
