---
id: T-L133
domain: logic
title: Support authored tile maps in the snapshot pipeline
status: done
priority: normal
depends_on: [T-L122, T-L127]
blocks: []
claimed_by: codex/t-l124-t-l133-worldgen-internal-split
completed_date: 2026-05-12
linked_debt: []
linked_adr: [ADR-001, ADR-005, ADR-007]
created: 2026-05-12
updated: 2026-05-12
---

# T-L133: Support Authored Tile Maps In The Snapshot Pipeline

## Result

- Added `generateAuthoredWorldSnapshot()` for externally authored or imported
  maps
- Derived worldgen-style analysis data from authored tiles so debug, summary,
  and spawn tooling stay available
- Allowed authored snapshots to opt into the same stage capture contract for
  the assembly snapshot

## Verification

- `pnpm --filter @civ/logic typecheck`
- `pnpm exec vitest run tests/worldgenInternalSplit.test.ts tests/worldgenGoldenFixtures.test.ts tests/worldgenBenchmarks.test.ts tests/riverGeneration.test.ts tests/terrainValidation.test.ts`
