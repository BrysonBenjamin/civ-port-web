---
id: T-L109
domain: logic
title: Add natural wonder registry and tile override architecture
status: in-progress
priority: high
depends_on: [T-L108]
blocks: []
claimed_by: claude/game-setup-next-steps-nrvw55
linked_debt: []
linked_adr: [ADR-001, ADR-002, ADR-005, ADR-008]
created: 2026-05-05
updated: 2026-05-05
---

# T-L109: Natural Wonder Base Architecture

Create the logic-side foundation for Civ-style natural wonders so multi-tile
wonder footprints, placement locks, and adjacency bonuses do not have to piggyback
forever on the ordinary feature system.

## Blocked By

`T-L108` should settle the expanded feature / volcano contract first so natural
wonder state can layer on top of a stable terrain-feature taxonomy.

## Scope

- Introduce a `NaturalWonderRegistry` with canonical IDs, footprint metadata,
  and placement constraints
- Decide and document the shared tile representation for wonders, whether that
  is a dedicated `naturalWonder` field or a tightly-scoped feature override
- Update map-generation and fixture code so natural-wonder placement can stamp
  multi-tile wonder footprints deterministically
- Prevent standard improvements and districts from being placed on wonder tiles
  unless a future rule explicitly allows it

## Relevant Files

- `packages/types/src/index.ts`
- `packages/logic/src/constants/index.ts`
- `packages/logic/src/state/initial.ts`
- `packages/logic/src/actions/handlers/placeDistrict.ts`
- `packages/logic/src/actions/handlers/buildImprovement.ts`

## Acceptance Criteria

- Shared game state can represent named natural wonders without ambiguous
  engine-only conventions
- Wonder placement supports multi-tile footprints and deterministic validation
- Core placement logic rejects improvements and districts on wonder-owned tiles
- The architecture is ready for adjacency and discovery hooks such as natural
  wonder Eurekas
