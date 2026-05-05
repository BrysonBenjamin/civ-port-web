---
id: T-P016
domain: portal
title: Game state inspector panel
status: done
priority: normal
depends_on: []
blocks: []
claimed_by: codex/t-l012-t-l013-t-p012
completed_date: 2026-05-04
adr_impact: [ADR-004]
linked_debt: []
linked_adr: []
created: 2026-05-03
updated: 2026-05-04
---

# T-P016: Game State Inspector Panel

Add a development-only panel for browsing raw `GameState` as structured JSON.

## What to Do

1. Gate the panel behind a development-only `?debug` URL param
2. Render `GameState` as a readable collapsible JSON tree
3. Keep the panel out of the production bundle path

## Acceptance Criteria

- Only visible in development when `?debug` is present
- Shows live `GameState` without mutating it
- Does not affect production bundle size or production UI
