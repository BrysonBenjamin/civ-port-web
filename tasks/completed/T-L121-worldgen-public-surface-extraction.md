---
id: T-L121
domain: logic
title: Extract worldgen public API out of initial.ts
status: done
priority: high
depends_on: [T-X009]
blocks: []
claimed_by: codex/t-l121-t-l127-worldgen-split
completed_date: 2026-05-12
linked_debt: []
linked_adr: [ADR-001, ADR-005, ADR-007]
created: 2026-05-12
updated: 2026-05-12
---

# T-L121: Extract Worldgen Public API Out Of `initial.ts`

## Result

- Added a dedicated `packages/logic/src/worldgen/` surface for the shared
  worldgen types, settings, pipeline runner, and analysis helpers
- Moved package consumers onto the stable `@civ/logic` barrel instead of
  importing from `state/initial.ts`
- Kept snapshot output stable while the implementation moved behind the new
  modules

## Verification

- `pnpm --filter @civ/logic typecheck`
- `pnpm --filter @civ/portal typecheck`
- `pnpm --filter @civ/engine typecheck`
- `git diff --check`
