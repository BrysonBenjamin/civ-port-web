---
id: T-L149
domain: logic
title: Split worldgen classification into independent relief and feature passes
status: in-progress
priority: high
depends_on: [T-X012]
blocks: [T-E118, T-P033]
claimed_by: civ-port-web@HEAD
linked_debt: []
linked_adr: [ADR-001, ADR-005, ADR-007]
created: 2026-05-16
updated: 2026-05-16
---

# T-L149: Worldgen Relief / Feature Pass Split

`mapgen-platform.md` still describes “feature placement” as the stage that emits
`hills`, `mountains`, `woods`, `rainforest`, and wetlands. In source, that
means hills and mountains short-circuit vegetation placement entirely, so
generated worlds cannot produce hill+forest or hill+rainforest combinations
even though the logic playground already models those review cases.

## Scope

- Split terrain resolution into:
  - base terrain classification
  - relief classification (`flat`, `hills`, `mountains`, and any volcanic
    decision that falls out of `T-X012`)
  - overlay feature placement (`woods`, `rainforest`, `marsh`, `reef`,
    `floodplains`, etc.)
- Refactor provisional/final worldgen passes so relief no longer occupies the
  same slot as vegetation and wetland features
- Update elevation baking so relief drives height while overlay features add
  their own secondary rules instead of impersonating relief
- Preserve a clean resource-placement handoff so resource rules stay separate
  from both relief and features
- Expand regression coverage for generated hill+woods / hill+rainforest worlds
  and authored-map parity

## Relevant Files

- `packages/logic/src/worldgen/terrain.ts`
- `packages/logic/src/state/initial.ts`
- `packages/logic/src/worldgen/resources.ts`
- `packages/logic/src/utils/terrainValidation.ts`
- `packages/logic/tests/terrainValidation.test.ts`
- `packages/logic/tests/worldgenGoldenFixtures.test.ts`

## Acceptance Criteria

- Generated snapshots can represent relief and overlay features independently
- Hill/mountain elevation logic is no longer encoded as a fake “feature”
- Resource placement still consumes worldgen output without needing engine-side
  inference
- Test coverage proves deterministic seeded output for the new split and
  includes at least one generated hill+woods or hill+rainforest case

## Progress

- Generated worldgen now emits `Tile.relief` separately from overlay
  `feature`, while authored/legacy consumers still normalize old
  `feature: hills|mountains` inputs for compatibility
- Elevation baking, validation, hydrology, spawn scoring, and resource
  placement now consume relief directly instead of inferring topography from
  overloaded feature state
- Regression coverage now includes generated hill+woods and hill+rainforest
  cases, plus tropical rainforest bias checks and refreshed golden fixtures

## Remaining Work

- Document the updated worldgen pass breakdown back into
  `docs/architecture/mapgen-platform.md`
- Decide whether `volcano` should remain feature-only long term or gain a more
  explicit relief-adjacent representation once the compatibility window closes
