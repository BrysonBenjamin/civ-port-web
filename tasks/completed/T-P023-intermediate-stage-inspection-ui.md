---
id: T-P023
domain: portal
title: Add intermediate stage inspection UI to Mapgen Studio
status: done
priority: normal
depends_on: [T-L128, T-E111]
blocks: []
claimed_by: codex/t-p017-t-p025-mapgen-studio
completed_date: 2026-05-12
linked_debt: []
linked_adr: [ADR-003]
created: 2026-05-12
updated: 2026-05-12
---

# T-P023: Add Intermediate Stage Inspection UI To Mapgen Studio

Added a stage inspection panel so the portal can regenerate with captured
worldgen stages and preview landmass, climate, hydrology, and assembly inside
the normal studio flow.

## Result

- Added a stage selector and enable toggle to the expert studio controls
- Reused the logic-owned stage capture contract and the `WORLDGEN_PREVIEW`
  preview payload to replay stage snapshots in the engine
- Built preview map data from captured stage snapshots so non-final stages can
  still render in the same viewport

## Verification

- `pnpm --filter @civ/portal typecheck`
- `git diff --check`
