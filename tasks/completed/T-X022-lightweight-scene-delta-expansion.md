---
id: T-X022
domain: cross
title: Expand the lightweight scene delta path beyond overlay-only updates
status: done
task_type: stabilization
priority: high
parent_epic: T-X019
delivery_wave: wave-3
depends_on: [T-X020, T-X021]
blocks: []
claimed_by: codex/t-x022-scene-deltas
completed_date: 2026-08-10
adr_impact: [ADR-003, ADR-005, ADR-006, ADR-007, ADR-014]
verification_surface: /play scene updates for units, selection, focus, and visibility without full scene replacement
linked_debt: [D-010]
linked_adr: [ADR-003, ADR-005, ADR-006, ADR-007, ADR-014]
created: 2026-05-20
updated: 2026-08-10
---

# T-X022: Lightweight Scene Delta Expansion

Extend the current lightweight update path so more visual changes can avoid a
full world replacement.

## Result

- Added canonical, bounded `UPDATE_UNITS`, `UPDATE_SELECTION`, and
  `UPDATE_VISIBILITY` visual-delta messages, deep payload validation, exhaustive
  lane metadata, and protocol-owned builders.
- Reduced `/play` full-scene invalidation to structural city and active-border
  changes, then routed unit, selection, and visibility changes through dedicated
  effects while retaining bootstrap reconstruction on connection and reconnect.
- Defined explicit unit and visibility budgets with reasoned full-bootstrap
  fallback when a delta is too large or changes visibility topology.
- Applied unit and visibility mutations atomically in the engine, preserved the
  exact prior scene on invalid references, and kept selection as presentation
  state rather than a scene mutation.
- Separated selection from focus so choosing a unit or hex does not implicitly
  move the camera, while the existing focus messages remain imperative visual
  deltas.
- Stabilized viewport memoization and production camera bounds so unit,
  selection, and visibility updates do not unnecessarily rebuild unrelated
  renderer state or recenter the view.
- Updated the IPC and visual-boundary documentation and expanded cross-boundary,
  reconnect, adapter, lane, and reducer regression coverage.

## Scope

- Add bounded delta-message categories for unit, selection, focus, and
  visibility updates where that materially reduces scene churn
- Keep the bootstrap path authoritative for full scene replacement
- Preserve clear validation and fallback behavior on both portal and engine
- Use the portal-side adapter and lane classification as the contract boundary

## Relevant Files

- `packages/protocol/src/index.ts`
- `apps/portal/src/app/play/page.tsx`
- `apps/portal/src/lib/engineSceneAdapter.ts`
- `apps/engine/src/environments/`

## Acceptance Criteria

- [x] Supported small-scene updates can travel through a lightweight path
- [x] Full scene replacement remains the explicit fallback for larger mutations
- [x] The delta path is described in the same lane vocabulary defined by `T-X021`

## Verification

- Portal Vitest: 9 files, 99 tests passed, including payload budgets, atomic
  fallback, scene identity, reconnect compaction, and adapter delta planning
- Root monorepo typecheck and lint passed
- Engine production build passed
- Portal production build reached its external asset collection phase but could
  not complete within the restricted environment
- `git diff --check` passed
