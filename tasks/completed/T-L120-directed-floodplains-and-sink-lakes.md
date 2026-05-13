---
id: T-L120
domain: logic
title: Resolve sink lakes and floodplains from the completed hydrology graph
status: done
priority: high
depends_on: [T-L116, T-L119, T-X009]
blocks: []
claimed_by: codex/t-l115-t-e110-river-parity
completed_date: 2026-05-12
adr_impact: [ADR-001, ADR-005, ADR-007, ADR-008]
linked_debt: []
linked_adr: [ADR-001, ADR-005, ADR-007, ADR-008]
created: 2026-05-10
updated: 2026-05-12
---

# T-L120: Directed Floodplains and Sink Lakes

Floodplains and sink lakes now resolve from the completed hydrology graph
instead of only from adjacency heuristics.

## Result

- Sink lakes are seeded and terminated as part of the directed hydrology pass
- Floodplain placement now reads downstream river path progress
- Early source-adjacent river tiles are excluded from floodplain eligibility

## Verification

- `pnpm exec vitest run -u tests/riverGeneration.test.ts tests/worldgenGoldenFixtures.test.ts`
- `pnpm --filter @civ/logic typecheck`
