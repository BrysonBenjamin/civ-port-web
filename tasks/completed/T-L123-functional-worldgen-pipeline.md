---
id: T-L123
domain: logic
title: Formalize the functional worldgen pipeline
status: done
priority: high
depends_on: [T-L121]
blocks: []
claimed_by: codex/t-l121-t-l127-worldgen-split
completed_date: 2026-05-12
linked_debt: []
linked_adr: [ADR-001, ADR-005, ADR-007]
created: 2026-05-12
updated: 2026-05-12
---

# T-L123: Formalize The Functional Worldgen Pipeline

## Result

- Added a reusable `runWorldgenPipeline()` helper and explicit synthesis passes
  for sampling, lakes, coastlines, moisture, hydrology, cliffs, floodplains,
  and map resolution
- Reworked world generation so the execution order is named and deterministic
- Kept `generateHexMap()` on the synthesis-only path while full snapshots still
  compose analysis on top

## Verification

- `pnpm --filter @civ/logic typecheck`
- `pnpm exec vitest run tests/riverGeneration.test.ts tests/worldgenGoldenFixtures.test.ts`
- `git diff --check`
