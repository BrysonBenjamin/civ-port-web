---
id: T-L108
domain: logic
title: Finish expansion-era feature taxonomy and legality rules
status: done
priority: high
completed_date: 2026-05-06
adr_impact: [ADR-001, ADR-005, ADR-007, ADR-008]
linked_debt: []
linked_adr: [ADR-001, ADR-005, ADR-007, ADR-008]
created: 2026-05-05
updated: 2026-05-06
---

# T-L108: Expansion Feature Taxonomy

Finished the shared feature roster and legality rules so expansion-era terrain
states are encoded in logic instead of scattered across renderer assumptions and
sandbox controls.

## Result

- Reconciled the shared feature roster around the expansion-era terrain states
  now carried through `@civ/types`, including `reef`, `floodplains`, `ice`,
  `oasis`, `volcano`, and `volcanic_soil`
- Added and hardened logic-owned terrain validation so illegal combinations such
  as reefs on ocean, floodplains without rivers, and volcanoes below
  mountain-grade elevation are rejected explicitly
- Kept feature IDs aligned across shared types, buffer math, generation, and
  sandbox-facing consumers
- Updated generated-map logic to validate emitted tile states against the same
  legality rules used by fixtures and inspector tooling

## Verification

- Feature legality coverage lives in
  `packages/logic/tests/terrainValidation.test.ts`
- Biome Inspector imports the shared validator from `@civ/logic`

## Relevant Files

- `packages/types/src/index.ts`
- `packages/math/src/bufferMath.ts`
- `packages/logic/src/state/initial.ts`
- `packages/logic/src/constants/index.ts`
- `packages/logic/src/index.ts`

## Acceptance Criteria

- The shared feature taxonomy covers the intended expansion-era terrain states
  without engine-local stopgaps
- Map generation and fixture creation reject invalid feature placement instead
  of silently emitting illegal tiles
- Buffer feature IDs remain stable and documented after the roster expansion
- Follow-on engine and sandbox tasks can consume the roster without redefining
  feature legality rules
