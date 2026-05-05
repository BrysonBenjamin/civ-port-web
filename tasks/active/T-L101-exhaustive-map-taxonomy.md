---
id: T-L101
domain: logic
title: Expand shared terrain, feature, resource, and improvement taxonomy
status: in-progress
priority: high
depends_on: []
blocks: [T-L102, T-L103, T-L104, T-L105, T-E102, T-E103, T-E105, T-E106]
claimed_by: "a278/civ-port-web@HEAD"
linked_debt: []
linked_adr: [ADR-001, ADR-002]
created: 2026-04-30
updated: 2026-04-30
---

# T-L101: Type Definitions for Exhaustive Maps

Establish the single source of truth for terrain, feature, resource, and
improvement state across `@civ/types`, `@civ/logic`, protocol snapshots, and
engine consumers.

## Why This Task Exists

The current repo has:

- shared `BaseTerrainType` without a first-class `coast`
- shared `TerrainFeature` that covers only a subset of requested overlays
- no shared tile-level `resource` field
- different improvement representations between `@civ/types` and
  `packages/logic/src/types.ts`
- no `HexTileState` interface to update, despite older task wording assuming one

This task should align the actual `Tile` shapes instead of inventing a parallel
tile interface unless a migration ADR says otherwise.

## Scope

- Expand shared unions for base terrain, feature, resource, and improvement
  state
- Decide how coast/ocean and land/sea oil are represented
- Add shared tile resource typing and reconcile shared vs logic improvement
  shapes
- Update protocol snapshots and any buffer/renderer consumers that rely on tile
  shape

## Relevant Files

- `packages/types/src/index.ts`
- `packages/logic/src/types.ts`
- `packages/protocol/src/index.ts`
- `packages/math/src/bufferMath.ts`
- `apps/engine/src/environments/shared/types.ts`

## Acceptance Criteria

- A single shared taxonomy exists for terrain, features, resources, and
  improvements
- Shared and logic tile shapes no longer drift on improvement/resource fields
- Coast handling is explicit in the type model
- Protocol and engine consumers compile against the new tile contract

