---
id: T-X007
domain: cross
title: Expose map seed and map type across portal, logic, and engine boundaries
status: done
priority: normal
completed_date: 2026-05-06
adr_impact: [ADR-001, ADR-003, ADR-005, ADR-007]
linked_debt: []
linked_adr: [ADR-001, ADR-003, ADR-005, ADR-007]
created: 2026-05-06
updated: 2026-05-06
---

# T-X007: Worldgen Settings Plumbing

Made seed and map type first-class worldgen settings across the logic,
portal-store, and engine-IPC boundaries instead of leaving them buried inside
logic initialization.

## Result

- Added shared `WorldgenSettings` / `MapGenerationType` typing
- Extended `createInitialState(settings?)` and `generateHexMap(..., settings?)`
  so callers can request explicit worldgen settings
- Added portal-store ownership of the currently active worldgen settings and
  made `resetGame(settings?)` rebuild the scenario from them
- Added `/play` query-param support for `?seed=<int>&mapType=pangaea|continents`
- Carried optional worldgen metadata in `INIT_MAP` protocol payloads and engine
  scene data
- Exposed the active map type and seed in the play HUD so the chosen settings
  are visible without opening code

## Relevant Files

- `packages/logic/src/state/initial.ts`
- `packages/logic/src/index.ts`
- `packages/protocol/src/index.ts`
- `apps/portal/src/store/useGameStore.ts`
- `apps/portal/src/app/play/page.tsx`
- `apps/engine/src/environments/shared/portalMessages.ts`

## Verification

- `pnpm --filter @civ/types typecheck`
- `pnpm --filter @civ/math typecheck`
- `pnpm --filter @civ/logic typecheck`
- `pnpm --filter @civ/engine typecheck`
- `pnpm --filter @civ/portal typecheck`
- `pnpm --filter @civ/logic test`
