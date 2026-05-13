---
id: T-L116
domain: logic
title: Add deterministic inland lake basin seeding
status: done
priority: high
depends_on: [T-L112, T-X008]
blocks: []
claimed_by: codex/t-l115-t-e110-river-parity
completed_date: 2026-05-12
adr_impact: [ADR-001, ADR-005, ADR-007, ADR-008]
linked_debt: []
linked_adr: [ADR-001, ADR-005, ADR-007, ADR-008]
created: 2026-05-09
updated: 2026-05-12
---

# T-L116: Inland Lake Basin Pass

Deterministic inland lake seeding now runs before river tracing, and basin
resolution feeds the same hydrology graph used by the river debug surfaces.

## Result

- Inland basins are seeded before rivers trace
- Lakes participate in moisture, routing, and termination checks
- Basin-trap fallback still converts trapped sinks into lakes when needed

## Verification

- `pnpm exec vitest run -u tests/riverGeneration.test.ts tests/worldgenGoldenFixtures.test.ts`
- `pnpm --filter @civ/logic typecheck`
