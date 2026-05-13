---
id: T-X009
domain: cross
title: Reach directed river hydrology parity with Civ-style edge flow
status: done
priority: high
depends_on: [T-X008, T-L115, T-L116, T-L117]
blocks: []
claimed_by: codex/t-l115-t-e110-river-parity
completed_date: 2026-05-12
adr_impact: [ADR-001, ADR-003, ADR-005, ADR-007, ADR-008]
linked_debt: []
linked_adr: [ADR-001, ADR-003, ADR-005, ADR-007, ADR-008]
created: 2026-05-10
updated: 2026-05-12
---

# T-X009: Directed River Hydrology Parity

The worldgen now exposes a directed river hydrology graph with source,
segment, termination, and floodplain metadata that matches the Civ-style
balancing surface much more closely.

## Result

- `GeneratedWorldSnapshot` now includes `riverPaths` and flow progress metadata
- Floodplains are driven by the completed hydrology graph
- Portal and engine debug views can inspect river source, flow, and sink data

## Verification

- `pnpm exec vitest run -u tests/riverGeneration.test.ts tests/worldgenGoldenFixtures.test.ts`
- `pnpm --filter @civ/logic typecheck`
- `pnpm --filter @civ/portal typecheck`
- `pnpm --filter @civ/engine typecheck`
