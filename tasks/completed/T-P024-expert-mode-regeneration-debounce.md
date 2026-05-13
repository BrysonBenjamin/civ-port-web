---
id: T-P024
domain: portal
title: Debounce expensive regeneration in expert mode
status: done
priority: normal
depends_on: [T-P019]
blocks: []
claimed_by: codex/t-p017-t-p025-mapgen-studio
completed_date: 2026-05-12
linked_debt: []
linked_adr: [ADR-003, ADR-005]
created: 2026-05-12
updated: 2026-05-12
---

# T-P024: Debounce Expensive Regeneration In Expert Mode

Added a debounced expert-mode apply path so rapid slider or text edits do not
force a full world regeneration on every keystroke.

## Result

- Buffered expert-mode edits behind a short debounce window
- Added queued/applying status feedback so the UI clearly shows when work is
  pending
- Kept the immediate manual apply button as a fallback for deliberate commits

## Verification

- `pnpm --filter @civ/portal typecheck`
- `git diff --check`
