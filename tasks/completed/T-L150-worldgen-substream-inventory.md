---
id: T-L150
domain: logic
title: Extract worldgen substream labels into a typed inventory module
status: done
priority: normal
depends_on: []
blocks: [T-X013]
claimed_by: civ-port-web@HEAD
linked_debt: []
linked_adr: [ADR-001]
created: 2026-05-16
updated: 2026-05-16
completed_date: 2026-05-16
---

# T-L150: Typed Worldgen Substream Inventory

`mapgen-platform.md` calls out the remaining magic-string problem in worldgen
substream labels. `random.ts` already centralizes the hash constants, but
callers still pass raw string literals such as `"landmass:relief"` and
`"hydrology:resources"` throughout the generator.

## Scope

- Add a dedicated `worldgen/substreams.ts` module exporting the canonical
  substream inventory as a typed constant or enum-like surface
- Move or re-export the known substream hash mapping through that module
- Replace raw caller strings with imports from the shared inventory
- Preserve seeded output exactly by keeping the current constant mapping stable

## Relevant Files

- `packages/logic/src/worldgen/random.ts`
- `packages/logic/src/state/initial.ts`
- `packages/logic/src/worldgen/hydrology.ts`
- `packages/logic/src/worldgen/resources.ts`
- `packages/logic/tests/worldgenInternalSplit.test.ts`

## Acceptance Criteria

- No active worldgen callsite relies on ad hoc substream string literals
- The full substream list is discoverable from one module
- Regression tests prove seed stability before and after the extraction

## Completion

- Added `worldgen/substreams.ts` as the canonical typed inventory for fixed and
  structured worldgen substream labels, with the pinned hash constants
  re-exported from the same module
- Replaced active worldgen caller literals with imports or helper calls while
  preserving the existing fallback-hash path for labels that were never pinned
- Verified stability with `worldgenInternalSplit` plus golden fixture coverage
