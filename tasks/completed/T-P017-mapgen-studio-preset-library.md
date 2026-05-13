---
id: T-P017
domain: portal
title: Add a preset library for Mapgen Studio
status: done
priority: high
depends_on: [T-L132]
blocks: []
claimed_by: codex/t-p017-t-p025-mapgen-studio
completed_date: 2026-05-12
linked_debt: []
linked_adr: [ADR-003]
created: 2026-05-12
updated: 2026-05-12
---

# T-P017: Add A Preset Library For Mapgen Studio

Added a preset library in `/play` so players can jump to curated world shapes
without leaving the canonical worldgen flow.

## Result

- Added preset cards sourced from `WORLDGEN_PRESET_DEFINITIONS`
- Kept preset application on the same draft/commit path as manual worldgen
  settings
- Folded preset selection into the canonical recipe/share flow so presets stay
  deterministic and shareable

## Verification

- `pnpm --filter @civ/portal typecheck`
- `git diff --check`
