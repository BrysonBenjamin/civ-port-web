---
id: T-E107
domain: engine
title: Add generated-world debug overlays and sandbox scenarios
status: done
priority: normal
completed_date: 2026-05-06
adr_impact: [ADR-003, ADR-005, ADR-006, ADR-007]
depends_on: [T-L110, T-L112]
blocks: []
claimed_by: worktree-254f
linked_debt: []
linked_adr: [ADR-003, ADR-005, ADR-006, ADR-007]
created: 2026-05-06
updated: 2026-05-06
---

# T-E107: Worldgen Debug Overlays

Added a dedicated engine sandbox for seeded world generation so the new logic
pipeline can be tuned visually instead of by reading raw JSON dumps.

## Result

- Added `WorldgenSeedPlaygroundScenario` with live `seed`, `mapType`,
  `mapSize`, and layer controls for terrain, elevation, moisture, temperature,
  tectonic pressure, and edge-ownership inspection
- Made the sandbox default to the new worldgen playground so the seeded map
  tooling is immediately available when the engine boots without an explicit
  environment override
- Added an on-screen summary panel plus click-driven tile inspector that expose
  worldgen metrics, spawn picks, and owned river/cliff edges
- Fixed sandbox `INIT_MAP` handling so carried `worldgen` metadata survives the
  engine scene-data conversion path

## Verification

- `pnpm --filter @civ/engine typecheck`
- `pnpm --filter @civ/portal typecheck`
- In-app browser DOM verification of the `worldgen-seed-playground` scenario,
  controls, summary panel, and tile inspector on `http://localhost:5173/`
