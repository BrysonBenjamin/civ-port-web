# ADR-014: Tech Tree Blueprint Structure & Progression State

**Date**: 2026-04-27
**Status**: Accepted
**Sprint**: 3.2 — Dual DAGs (Science & Culture)

---

## Context

Sprint 3.1 established the Event Bus and the Eureka/Inspiration system. Eurekas fire when
specific game actions occur and record awarded IDs in `player.unlockedEurekas`. However, the
`EurekaReward.percent` field (the research boost) was never applied — there was no progression
state to target.

Sprint 3.2 introduces the Science (Technology) and Culture (Civics) progression trees as dual
Directed Acyclic Graphs (DAGs). Three design tensions must be resolved:

1. **Blueprint vs. state separation**: How do we keep the static "rules" (node costs,
   prerequisites, what a tech grants) cleanly separated from the mutable "progress" (how far
   along a player is)?

2. **Cycle prevention**: Prerequisites form a DAG. How do we guarantee the graph stays acyclic
   without expensive runtime checks on every turn?

3. **Eureka integration**: The Sprint 3.1 Eureka system fires mid-action (inside
   `buildImprovement.perform()`). The progression boost must apply immediately and may instantly
   complete a research node — all within the same synchronous `dispatch()` call.

---

## Decision

### 1. Blueprint/State Separation via Two Distinct Layers

**Static Blueprint Layer** — pure JSON-like constants, never stored in `GameState`:

```
systems/progression/
├── progressionTypes.ts   ← TechNode / CivicNode / NodeUnlock interface definitions
├── techTree.ts           ← TECH_NODES: Record<string, TechNode>  (static constant)
└── civicTree.ts          ← CIVIC_NODES: Record<string, CivicNode> (static constant)
```

Each `ProgressionNode` record carries only serializable data:
- `id`, `name`, `cost`, `era`, `prerequisites: string[]`, `unlocks: NodeUnlock[]`

`NodeUnlock` is a discriminated union of four variants:
- `{ type: "MODIFIER";        modifier: Omit<ActiveModifier, "id"> }`
- `{ type: "POLICY_CARD";     cardId: string }`
- `{ type: "GOVERNMENT";      frameId: string }`
- `{ type: "UNIT_BLUEPRINT";  unitTypeId: string }`

No functions, no closures. The blueprint is as inert as a JSON config file.

**Mutable State Layer** — lives inside `Player` in `GameState`:

```typescript
interface ResearchProgress {
  readonly unlockedNodes:        readonly string[];       // completed node IDs
  readonly activeResearch:       string | null;           // currently researching
  readonly accumulatedProgress:  Record<string, number>;  // nodeId → science/culture invested
}
```

`Player` gains two optional fields:

```typescript
readonly scienceProgress?: ResearchProgress;
readonly cultureProgress?: ResearchProgress;
```

Optional fields preserve backwards-compatibility with all existing test factories. The system
defaults to `EMPTY_RESEARCH_PROGRESS` (`{ unlockedNodes: [], activeResearch: null,
accumulatedProgress: {} }`) when the field is absent.

### 2. Cycle Prevention

**Primary mechanism — construction-time invariant**: Blueprint objects are static TypeScript
constants. The author writes them once and verifies correctness by inspection (the same way
`ActionRegistry` entries are verified). A node can only reference prerequisite IDs that appear
earlier in the same file, making circular references visually obvious.

**Secondary mechanism — `validateDAG()` utility**: `progressionSystem.ts` exports a
`validateDAG(nodes)` function implementing Kahn's topological sort algorithm. It throws if any
node references a non-existent prerequisite or if a cycle is detected. This is called in the
DAG-invariant tests and may be called in `setupEventBus()` in development builds.

```typescript
// Kahn's algorithm: O(V+E), deterministic, no randomness required
export function validateDAG(nodes: Record<string, ProgressionNode>): void { ... }
```

The topological sort uses a `string[]` queue (not a `Set`) to preserve deterministic ordering.

### 3. END_TURN Integration

`runProgressionSystem` is added to the `SYSTEM_PIPELINE` array in `systems/pipeline.ts`,
after `runHealingSystem`. It:

1. Computes **per-turn Science** from each active-player city's canonical
   center-plus-worked-tiles yield snapshot.
2. Computes **per-turn Culture** from that same canonical city snapshot.
3. Adds both yields to `accumulatedProgress[activeResearch]` for the respective trees.
4. If `accumulated >= node.cost`, immediately calls `unlockNode()`, which:
   - Moves `node.id` into `unlockedNodes`
   - Clears `activeResearch` (player must choose next research)
   - Applies all `NodeUnlock` entries (adds modifiers to `activeModifiers`, policy cards
     to `player.unlockedCards`, etc.)
   - Appends log entries

Science and culture progress is computed from tiles — **not from `player.treasury`** — to avoid
polluting the treasury with research-only quantities and to keep each system's concern isolated.

### 4. Eureka Integration (Bridging Sprint 3.1)

`awardEureka()` in `eurekaListener.ts` is extended to call `applyEurekaBoostToProgress()` from
`progressionSystem.ts` immediately after recording the Eureka ID. This creates a one-directional
import chain:

```
eurekaListener.ts  →  progressionSystem.ts  →  techTree.ts / civicTree.ts
                                            →  progressionTypes.ts
```

No circular dependency exists. `progressionSystem.ts` never imports from `eurekaListener.ts`.

The boost is applied to `accumulatedProgress[techId]` regardless of whether that node is the
`activeResearch` target. This matches Civ 6 behaviour: Eureka progress is stored and counts
toward the node whenever the player starts researching it. If the boost alone pushes accumulated
past the cost, `unlockNode()` is called immediately — the node completes mid-action, before
the END_TURN pipeline.

### 5. SET_RESEARCH Action

A new `SetResearchCommand` + `SetResearchAction` gives players explicit control:

```typescript
{ type: "SET_RESEARCH"; tree: "science" | "culture"; nodeId: string }
```

`validate()` checks: node exists, not already unlocked, all prerequisites are in
`unlockedNodes`. `perform()` sets `activeResearch` and logs the intent.

---

## Consequences

**Positive**:
- Static blueprints are zero-cost at runtime (no deserialization, no hydration)
- `GameState` remains 100% JSON-serializable — no functions in state
- Two trees progress independently and can advance on the same turn
- Eureka boosts apply immediately (mid-action) and can instantly complete a node
- Adding a new tech/civic requires only a new entry in `techTree.ts` / `civicTree.ts`
- `validateDAG()` catches blueprint authoring errors in test runs

**Trade-offs**:
- The original Science-to-`data` and Culture-to-`credits` aliases were removed
  by the T-X027 amendment below.
- Player-scoped modifier unlocks (`ALL_CITIES_OF_PLAYER`) in blueprints use GLOBAL scope for
  Sprint 3.2; player-ID substitution is a Sprint 3.3+ concern
- Optional `scienceProgress?` / `cultureProgress?` fields mean the system silently no-ops for
  players who have never set a research target (intentional: not all games use the tech tree)

---

## Files Affected

| File | Change |
|------|--------|
| `systems/progression/progressionTypes.ts` | New — ProgressionNode, TechNode, CivicNode, ResearchProgress, NodeUnlock, EMPTY_RESEARCH_PROGRESS |
| `systems/progression/techTree.ts` | New — TECH_NODES static blueprint (5 nodes) |
| `systems/progression/civicTree.ts` | New — CIVIC_NODES static blueprint (3 nodes) |
| `systems/progression/progressionSystem.ts` | New — runProgressionSystem, applyEurekaBoostToProgress, validateDAG |
| `systems/progression/eurekaListener.ts` | Modified — awardEureka() now calls applyEurekaBoostToProgress() |
| `systems/pipeline.ts` | Modified — add runProgressionSystem to SYSTEM_PIPELINE |
| `actions/handlers/setResearch.ts` | New — SetResearchCommand + SetResearchAction |
| `actions/registry.ts` | Modified — register SET_RESEARCH |
| `types.ts` | Modified — Player += scienceProgress?, cultureProgress?; Command += SetResearchCommand |
| `index.ts` | Modified — export progression types and functions |
| `apps/portal/src/store/useGameStore.ts` | Modified — seed progression fields in createInitialState |
| `tests/progression.test.ts` | New — multi-turn simulation + DAG invariant + snapshot tests |

---

## Amendment — 2026-08-17 (T-X027)

Wave 3 replaces the four-channel prototype with independent `food`,
`production`, `gold`, `science`, `culture`, and `faith` values. Research now
reads Science and Culture from the same city-center-plus-worked-tiles snapshot
used by the rest of the economy; it no longer scans all territory or adds an
implicit population Science bonus. Gold and Faith are the only player
stockpiles, while Food, Production, Science, and Culture remain scoped to their
city or progression consumers. This amendment supersedes the aliasing trade-off
and yield formulas described in the original decision without changing the
research DAG or Eureka contracts.
