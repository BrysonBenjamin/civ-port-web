---
id: T-L119
domain: logic
title: Add no-loop routing, bend penalties, and stronger confluence shaping
status: done
priority: high
depends_on: [T-L118]
blocks: [T-L120]
claimed_by: codex/t-l115-t-e110-river-parity
completed_date: 2026-05-12
adr_impact: [ADR-001, ADR-005, ADR-007, ADR-008]
linked_debt: []
linked_adr: [ADR-001, ADR-005, ADR-007, ADR-008]
created: 2026-05-10
updated: 2026-05-12
---

# T-L119: River Flow Constraints and Bend Control

Rivers now follow harder hydrology rules: no self-loops, stronger bend
penalties, and cleaner merges into existing river flow.

## Result

- Pathfinding rejects local loops and switchbacks
- Bend penalties keep rivers smoother while still downhill-seeking
- Regression checks confirm the river graph stays acyclic

## Verification

- `pnpm exec vitest run -u tests/riverGeneration.test.ts tests/worldgenGoldenFixtures.test.ts`
- `pnpm --filter @civ/logic typecheck`
