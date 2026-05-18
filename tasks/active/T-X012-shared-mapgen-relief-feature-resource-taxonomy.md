---
id: T-X012
domain: cross
title: Split shared mapgen tile taxonomy into terrain, relief, feature, and resource lanes
status: in-progress
priority: high
depends_on: []
blocks: [T-L149, T-E118, T-P033, T-E102, T-E103, T-E106]
claimed_by: civ-port-web@HEAD
linked_debt: []
linked_adr: [ADR-001, ADR-003, ADR-005, ADR-007]
created: 2026-05-16
updated: 2026-05-16
---

# T-X012: Shared Mapgen Relief / Feature / Resource Taxonomy

The current shared `Tile` contract overloads `feature` with two different
concepts:

- relief states such as `hills` and `mountains`
- overlay features such as `woods`, `rainforest`, `marsh`, and `reef`

That mismatch leaks into worldgen, the engine sandbox, and the `/play`
inspectors. The logic playground already hints at the desired split: the
single-tile explorer has an explicit `relief` control while the seeded-world
inspectors still collapse everything back into one `feature` field.

## Scope

- Add a shared `ReliefType` lane to the map/tile taxonomy in `@civ/types`
- Keep `baseTerrain`, `relief`, `feature`, and `resource` as distinct concepts
  across shared types, protocol payloads, and snapshot/debug structures
- Define compatibility rules for transitional consumers that still expect a
  single `feature` field
- Clarify whether `volcano` remains a feature, becomes relief-adjacent, or
  needs a combined representation before the rollout lands
- Ensure the new taxonomy leaves a clean separate area for resources in both
  gameplay/state contracts and inspection surfaces

## Relevant Files

- `packages/types/src/index.ts`
- `packages/protocol/src/index.ts`
- `packages/math/src/bufferMath.ts`
- `packages/logic/src/worldgen/types.ts`
- `apps/engine/src/environments/sandbox/scenarios/terrain/BiomeInspectorScenario.tsx`
- `apps/engine/src/environments/sandbox/scenarios/terrain/WorldgenSeedPlaygroundScenario.tsx`
- `apps/portal/src/components/play/PlayTileInspector.tsx`

## Acceptance Criteria

- Shared tile contracts distinguish terrain, relief, features, and resources
  without engine-only or logic-only enums
- The cross-package rollout path is documented so engine and portal consumers
  can migrate without forking the schema
- Existing worldgen/resource rendering tasks have a clear upstream taxonomy
  dependency instead of relying on the already-completed `T-L101`
- The new contract supports hill-or-mountain relief plus vegetation/resource
  combinations that the current playground already reviews conceptually

## Progress

- Shared `Tile` contracts now carry a first-class `relief` lane and ship
  compatibility helpers for transitional consumers
- Worldgen debug/summary surfaces now include relief distribution plus tropical
  biome reporting that can be consumed by both `/play` and the engine sandbox
- Buffer encoding still preserves legacy single-channel feature expectations by
  deriving the packed feature id from relief plus overlay feature at render
  time

## Remaining Work

- Finish rolling the grouped relief / feature / resource reporting into full
  Mapgen Studio comparison surfaces
- Remove compatibility reliance on `feature: hills|mountains` once authored
  data and downstream consumers no longer need the fallback path
