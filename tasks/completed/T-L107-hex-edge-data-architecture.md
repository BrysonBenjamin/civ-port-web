---
id: T-L107
domain: logic
title: Add shared hex-edge ownership for rivers and cliffs
status: done
priority: high
completed_date: 2026-05-06
adr_impact: [ADR-001, ADR-003, ADR-005, ADR-007, ADR-008]
linked_debt: []
linked_adr: [ADR-001, ADR-003, ADR-005, ADR-007, ADR-008]
created: 2026-05-05
updated: 2026-05-06
---

# T-L107: Hex Edge Data Architecture

Introduced first-class shared edge ownership so rivers and cliffs now exist
between tiles instead of being approximated as face-level tile properties.

## Result

- Extended the shared tile contract with canonical owned edges `NE`, `E`, and
  `SE` plus stable `flat` / `river` / `cliff` edge typing
- Added reusable shared helpers in `@civ/math` for resolving edge ownership,
  shared edge type, river separation, and cliff separation across all six
  adjacency directions
- Updated logic consumers such as district validation and map generation to rely
  on shared edge ownership instead of inferred local conventions
- Aligned protocol-carried tile snapshots and buffer math with the same edge
  contract so renderer and logic consumers no longer invent local adapters

## Verification

- Edge ownership helpers cover all six adjacent directions in
  `packages/logic/tests/terrainValidation.test.ts`
- Mixed edge-mask packing and decoding coverage lives in
  `packages/logic/tests/terrainValidation.test.ts`

## Relevant Files

- `packages/types/src/index.ts`
- `packages/math/src/hexMath.ts`
- `packages/math/src/index.ts`
- `packages/logic/src/utils/hexMath.ts`
- `packages/logic/src/state/initial.ts`
- `packages/protocol/src/index.ts`

## Acceptance Criteria

- Shared tile state can represent edge-owned rivers and cliffs without double
  encoding the same border on both adjacent hexes
- A pure helper can determine whether any two adjacent hexes are separated by a
  river regardless of which hex owns the edge
- Protocol and math consumers can carry the edge data without inventing local
  enums or shape adapters
- Test coverage includes all six adjacency directions and at least one cliff /
  river mixed case
