---
id: T-L118
domain: logic
title: Bias river sources using rainfall and upland drainage heuristics
status: done
priority: high
depends_on: [T-X008, T-L115, T-L117]
blocks: [T-L119]
claimed_by: codex/t-l115-t-e110-river-parity
completed_date: 2026-05-12
adr_impact: [ADR-001, ADR-005, ADR-007, ADR-008]
linked_debt: []
linked_adr: [ADR-001, ADR-005, ADR-007, ADR-008]
created: 2026-05-10
updated: 2026-05-12
---

# T-L118: Rainfall-Driven River Sources

River source selection now explicitly prefers humid uplands and drainage-
favorable terrain before the directed edge contract lands.

## Result

- Source scoring now mixes moisture, uplift, inland distance, and drainage
- The generator rejects obviously dry uplands before they can spawn rivers
- Regression coverage checks that accepted sources stay biased toward wetter
  uplands

## Verification

- `pnpm exec vitest run -u tests/riverGeneration.test.ts tests/worldgenGoldenFixtures.test.ts`
- `pnpm --filter @civ/logic typecheck`
