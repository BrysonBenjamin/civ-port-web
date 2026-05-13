---
id: T-P021
domain: portal
title: Add local saved generators to Mapgen Studio
status: done
priority: normal
depends_on: [T-L132]
blocks: []
claimed_by: codex/t-p017-t-p025-mapgen-studio
completed_date: 2026-05-12
linked_debt: []
linked_adr: [ADR-003]
created: 2026-05-12
updated: 2026-05-12
---

# T-P021: Add Local Saved Generators To Mapgen Studio

Added a local saved-generator library so worldgen recipes can be stored,
reapplied, renamed, duplicated, and removed without leaving the studio.

## Result

- Added a localStorage-backed saved generator store with canonical recipe text
- Supported save, apply, load, duplicate, rename, and delete actions from the
  expert sidebar
- Canonicalized loaded recipes on read so the saved library stays aligned with
  the logic-owned generator contract

## Verification

- `pnpm --filter @civ/portal typecheck`
- `git diff --check`
