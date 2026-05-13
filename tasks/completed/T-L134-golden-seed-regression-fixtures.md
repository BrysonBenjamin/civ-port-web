---
id: T-L134
domain: logic
title: Add golden-seed regression fixtures for worldgen refactors
status: done
priority: high
depends_on: []
blocks: []
claimed_by: codex/t-l134-t-l136-t-p018-t-p022
completed_date: 2026-05-12
adr_impact: [ADR-001, ADR-005]
linked_debt: []
linked_adr: [ADR-001, ADR-005]
created: 2026-05-12
updated: 2026-05-12
---

# T-L134: Add Golden-Seed Regression Fixtures For Worldgen Refactors

Captured four deterministic worldgen regression fixtures in
`packages/logic/tests/worldgenGoldenFixtures.test.ts` so the refactor stream has
stable summary, spawn, and river diagnostics to compare against.

## Result

- Added snapshot-backed fixtures for pangaea, continents, wrapped continents,
  and dense-river variants
- Captured summaries, spawn recommendations, and river diagnostics in a
  lightweight fixture object
- Wrote the generated snapshot file at
  `packages/logic/tests/__snapshots__/worldgenGoldenFixtures.test.ts.snap`

## Verification

- `pnpm exec vitest run tests/worldgenGoldenFixtures.test.ts -u`
- `pnpm exec vitest run tests/worldgenGoldenFixtures.test.ts tests/worldgenBenchmarks.test.ts`
- `pnpm --filter @civ/logic typecheck`
