---
id: T-L105
domain: logic
title: Extend strategic resource accumulation to the full resource roster
status: blocked
priority: high
depends_on: [T-L101]
blocks: []
claimed_by: null
linked_debt: []
linked_adr: [ADR-001, ADR-002]
created: 2026-04-30
updated: 2026-04-30
---

# T-L105: Strategic Resource Accumulation System

Extend the existing end-turn strategic-resource system beyond the current
`iron` / `horses` path and bind it to shared tile resource state.

## Blocked By

`runResourceSystem` already exists, but `T-L101` must first expand the shared
resource taxonomy so accumulation logic is driven by actual tile/resource data.

## Scope

- Extend `ResourceType`, ledger handling, and generation rules to the wider
  strategic resource set
- Decouple generation from improvement type alone so improvement + tile resource
  determine output
- Support special cases such as land/sea oil without forking the system
- Revisit storage-cap behavior once district/building bonuses are modeled; do
  not hardcode Encampment caps into unrelated systems

## Relevant Files

- `packages/logic/src/systems/resources/resourceSystem.ts`
- `packages/logic/src/constants/index.ts`
- `packages/logic/src/types.ts`
- `packages/logic/tests/improveTile.test.ts`

## Acceptance Criteria

- End-turn resource generation is driven by resource-bearing improved tiles
- The strategic resource roster extends beyond the current two-resource setup
- Stockpile caps remain respected through the existing ledger model
- Tests cover at least one new strategic resource beyond iron/horses
