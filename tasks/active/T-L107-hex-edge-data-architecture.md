---
id: T-L107
domain: logic
title: Add shared hex-edge ownership for rivers and cliffs
status: in-progress
priority: high
depends_on: []
blocks: [T-L108, T-E035]
claimed_by: b92a/civ-port-web@HEAD
linked_debt: []
linked_adr: [ADR-001, ADR-003, ADR-005, ADR-007, ADR-008]
created: 2026-05-05
updated: 2026-05-05
---

# T-L107: Hex Edge Data Architecture

Introduce first-class shared edge ownership so rivers and cliffs can exist
between tiles instead of being approximated as face-level tile properties.

## What to Do

1. Extend the shared tile contract with an `edges` field that owns exactly the
   `NE`, `E`, and `SE` edges for each hex
2. Define a stable encoding for `flat`, `river`, and `cliff` that works in
   shared types, logic, math helpers, and protocol payloads
3. Add pure adjacency helpers that resolve which tile owns the shared boundary
   for any adjacent pair
4. Expose a reusable `areHexesSeparatedByRiver(hexA, hexB)` helper so district
   validation, movement rules, and map generation can rely on one rule source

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
