---
id: T-E111
domain: engine
title: Add a pass-stage replay scenario for worldgen debugging
status: done
priority: normal
depends_on: [T-L128]
blocks: [T-E112, T-E113, T-P023]
claimed_by: codex/t-e111-t-e114-worldgen-preview
completed_date: 2026-05-12
linked_debt: []
linked_adr: [ADR-003, ADR-005, ADR-006]
created: 2026-05-12
updated: 2026-05-12
---

# T-E111: Add A Pass-Stage Replay Scenario For Worldgen Debugging

## Result

Added a dedicated sandbox stage replay scenario in
`apps/engine/src/environments/sandbox/scenarios/terrain/WorldgenStageReplayScenario.tsx`
that replays the captured landmass, climate, hydrology, and assembly stages
inside the normal engine viewport.

## Scope

- Add a sandbox or preview scenario that can scrub through intermediate
  worldgen stages
- Reuse the normal engine camera, overlay, and viewport tooling
- Keep stage replay optional and isolated from the production render flow
- Make the scenario useful for balancing landmass, climate, hydrology, and
  final assembly

## Acceptance Criteria

- The engine can replay named worldgen stages without a separate renderer
- Stage replay integrates with existing debug controls cleanly
- Stage playback stays aligned with the logic-owned stage contract

## Verification

- `pnpm --filter @civ/engine typecheck`
- `pnpm --filter @civ/portal typecheck`
- `pnpm --filter @civ/logic typecheck`
