---
id: T-E105
domain: engine
title: Render player-built improvements as tile meshes with suppression rules
status: blocked
priority: high
depends_on: [T-L101, T-L103]
blocks: []
claimed_by: null
linked_debt: []
linked_adr: [ADR-005, ADR-006, ADR-007]
created: 2026-04-30
updated: 2026-04-30
---

# T-E105: Improvement Mesh Integration

Render built improvements on top of terrain and establish explicit rules for
when improvement meshes suppress or replace underlying feature meshes.

## Blocked By

The current shared improvement taxonomy is much narrower than the requested Civ
set, and placement rules are still duplicated between logic actions. `T-L101`
and `T-L103` should settle the type and validation surface first.

## Scope

- Add improvement asset mappings for farms, mines, quarries, camps, pastures,
  fishing boats, plantations, lumber mills, and oil wells
- Build suppression rules such as mine-over-woods or quarry-over-marsh
- Make instance placement hill-aware and compatible with resource meshes

## Relevant Files

- `packages/assets/src/index.ts`
- `apps/engine/src/FeatureAssetInstanced.tsx`
- `apps/engine/src/ClutterInstanced.tsx`
- `packages/types/src/index.ts`
- `packages/protocol/src/index.ts`

## Acceptance Criteria

- Improvement meshes render from shared tile state
- Suppression/replacement behavior is explicit and tested in sandbox fixtures
- Improvement placement remains stable on displaced or elevated terrain

