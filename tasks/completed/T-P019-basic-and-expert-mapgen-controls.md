---
id: T-P019
domain: portal
title: Split Mapgen Studio controls into basic and expert modes
status: done
priority: high
depends_on: [T-L132]
blocks: [T-P020, T-P024, T-P025]
claimed_by: codex/t-p017-t-p025-mapgen-studio
completed_date: 2026-05-12
linked_debt: []
linked_adr: [ADR-003]
created: 2026-05-12
updated: 2026-05-12
---

# T-P019: Split Mapgen Studio Controls Into Basic And Expert Modes

Added a basic/expert split in Mapgen Studio so casual mapgen stays simple while
advanced recipe-backed editing stays available behind an explicit switch.

## Result

- Added a mode toggle that persists locally between sessions
- Kept the standard map controls in the basic path and moved recipe/import,
  saved-generator, and stage-inspection tools into the expert path
- Added expert-mode regeneration debounce so live edits do not hammer world
  synthesis on every slider tick

## Verification

- `pnpm --filter @civ/portal typecheck`
- `git diff --check`
