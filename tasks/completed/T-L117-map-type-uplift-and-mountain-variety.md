---
id: T-L117
domain: logic
title: Increase pangaea and continents uplift variety
status: done
priority: high
depends_on: [T-L112, T-X008]
blocks: []
claimed_by: codex/t-l115-t-e110-river-parity
completed_date: 2026-05-12
adr_impact: [ADR-001, ADR-005, ADR-007]
linked_debt: []
linked_adr: [ADR-001, ADR-005, ADR-007]
created: 2026-05-09
updated: 2026-05-12
---

# T-L117: Map-Type Uplift and Mountain Variety

Pangaea and continents now expose stronger ridge systems and more varied
upland pockets, which feed the river source and flow passes.

## Result

- Upland redistribution now produces more ridge and hill variation
- Mountain and hill counts remain non-degenerate across map types and seeds
- The river source pass receives better terrain inputs from the uplift field

## Verification

- `pnpm exec vitest run -u tests/riverGeneration.test.ts tests/worldgenGoldenFixtures.test.ts`
- `pnpm --filter @civ/logic typecheck`
