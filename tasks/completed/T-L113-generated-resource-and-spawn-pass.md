---
id: T-L113
domain: logic
title: Add biome-aware resource placement and formal spawn validation for generated maps
status: done
priority: normal
completed_date: 2026-05-06
adr_impact: [ADR-001, ADR-005, ADR-007]
depends_on: [T-L110, T-L111]
blocks: []
claimed_by: worktree-254f
linked_debt: []
linked_adr: [ADR-001, ADR-005, ADR-007]
created: 2026-05-06
updated: 2026-05-06
---

# T-L113: Resource and Spawn Post-Processing

Replaced the minimal post-processing heuristics with biome-aware resource
placement and a first-class spawn-selection pass for seeded starts.

## Result

- Rebuilt resource placement around terrain, feature, temperature, moisture,
  tectonics, and coastal context instead of one-off local checks
- Added deterministic category-aware placement targets and spacing rules so
  resources cluster more intentionally and stay improvable
- Replaced hardcoded spawn-tile repair with scored start selection that chooses
  passable settler/escort positions from the generated map itself
- Added regression coverage for resource validity, spawn passability, and
  deterministic starter selection across multiple seeds and map types

## Verification

- `pnpm --filter @civ/logic typecheck`
- `pnpm --filter @civ/logic test`
