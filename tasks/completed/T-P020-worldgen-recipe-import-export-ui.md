---
id: T-P020
domain: portal
title: Add WorldgenRecipe import and export UI
status: done
priority: normal
depends_on: [T-L130, T-L132, T-P019]
blocks: []
claimed_by: codex/t-p017-t-p025-mapgen-studio
completed_date: 2026-05-12
linked_debt: []
linked_adr: [ADR-003]
created: 2026-05-12
updated: 2026-05-12
---

# T-P020: Add `WorldgenRecipe` Import And Export UI

Added canonical recipe import/export tools to Mapgen Studio so users can paste,
upload, copy, and share generator recipes without duplicating parser logic in
the portal.

## Result

- Added canonical recipe serialization and validation helpers in
  `apps/portal/src/lib/worldgenStudio.ts`
- Wired a recipe import box, upload flow, validation feedback, and export copy
  action into the expert sidebar
- Encoded recipe payloads into the share-link query string so recipe-backed
  links stay deterministic and URL-safe

## Verification

- `pnpm --filter @civ/portal typecheck`
- `git diff --check`
