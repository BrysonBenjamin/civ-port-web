---
id: T-L152
domain: logic
title: Separate spawn scoring from worldgen debug analysis output
status: done
priority: normal
depends_on: []
blocks: []
claimed_by: civ-port-web@HEAD
linked_debt: []
linked_adr: [ADR-001, ADR-003, ADR-007]
created: 2026-05-16
updated: 2026-05-17
completed_date: 2026-05-17
---

# T-L152: Spawn / Analysis Decoupling

`mapgen-platform.md` points out that `analysis.ts` currently mixes two separate
concerns:

- passive debug export for inspection
- active spawn scoring logic

That coupling bleeds `spawnScore` into debug structs consumed by the portal and
engine even when the caller only wants raw worldgen signals.

## Scope

- Remove or isolate spawn-score calculation from the passive debug analysis
  struct
- Move the authoritative score computation behind `spawn.ts`-owned functions
- Update snapshot builders and inspector consumers so spawn information is
  requested intentionally instead of riding along in every debug tile
- Preserve current spawn recommendation behavior and deterministic output

## Relevant Files

- `packages/logic/src/worldgen/analysis.ts`
- `packages/logic/src/worldgen/spawn.ts`
- `packages/logic/src/worldgen/types.ts`
- `apps/portal/src/components/play/PlayTileInspector.tsx`
- `apps/engine/src/environments/sandbox/scenarios/terrain/WorldgenSeedPlaygroundScenario.tsx`

## Acceptance Criteria

- Raw debug tiles can exist without embedded spawn-score ownership
- Spawn scoring has its own tested contract and remains deterministic
- Portal and engine inspectors only show spawn data through an explicit,
  documented surface
