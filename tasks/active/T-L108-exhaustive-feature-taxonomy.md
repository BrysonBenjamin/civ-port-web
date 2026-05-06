---
id: T-L108
domain: logic
title: Finish expansion-era feature taxonomy and legality rules
status: in-progress
priority: high
depends_on: [T-L107]
blocks: [T-E102, T-L109, T-X006]
claimed_by: b92a/civ-port-web@HEAD
linked_debt: []
linked_adr: [ADR-001, ADR-005, ADR-007, ADR-008]
created: 2026-05-05
updated: 2026-05-05
---

# T-L108: Expansion Feature Taxonomy

Audit and finish the shared feature roster so Gathering Storm placement rules
are encoded in logic instead of scattered across renderer assumptions and
sandbox controls.

## Blocked By

`T-L107` should land first so floodplains and other river-coupled features can
validate against real edge ownership instead of inferred neighbor state.

## Scope

- Reconcile the existing shared feature set with the target Civ 6 roster,
  preserving already-landed entries such as `reef`, `floodplains`,
  `geothermal_fissure`, `ice`, and `volcanic_soil`
- Add the missing `volcano` representation and any wonder-ready feature IDs or
  companion constants needed for later natural-wonder work
- Harden map-generation legality rules so reefs only spawn on `coast`,
  floodplains require a river edge, volcanoes map to mountain-grade terrain,
  and incompatible feature / terrain combinations fail loudly
- Ensure feature encoding stays aligned between shared types, logic generation,
  and buffer math IDs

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
