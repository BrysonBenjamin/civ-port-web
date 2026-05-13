---
id: T-L115
domain: logic
title: Tune river source selection and minimum path quality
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

# T-L115: River Source and Length Tuning

River source selection now prefers wetter uplands, and accepted paths must pass
the minimum length gate before they are committed to the map.

## Result

- Source scoring now combines inland distance, uplift, and rainfall
- Accepted rivers carry explicit segments and path-length metadata
- Short or low-quality traces are rejected before they stamp river edges

## Verification

- `pnpm exec vitest run -u tests/riverGeneration.test.ts tests/worldgenGoldenFixtures.test.ts`
- `pnpm --filter @civ/logic typecheck`
