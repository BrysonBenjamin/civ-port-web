---
id: T-P022
domain: portal
title: Add a worldgen comparison view
status: done
priority: normal
depends_on: []
blocks: []
claimed_by: codex/t-l134-t-l136-t-p018-t-p022
completed_date: 2026-05-12
adr_impact: [ADR-003]
linked_debt: []
linked_adr: [ADR-003]
created: 2026-05-12
updated: 2026-05-12
---

# T-P022: Add A Worldgen Comparison View

Added a side-by-side comparison surface in `/play` so users can compare the
current generated world against a second deterministic worldgen configuration.

## Result

- Added `apps/portal/src/lib/worldgenComparison.ts` to format summary and
  resource deltas from existing snapshot output
- Extended `MapgenSidebar` with a comparison toggle, second configuration
  controls, and side-by-side summary/resource rows
- Kept the comparison layer logic-free by reusing `GeneratedWorldSnapshot`
  summaries instead of introducing a new comparison contract

## Verification

- `pnpm --filter @civ/portal typecheck`
- `pnpm --filter @civ/logic typecheck`
