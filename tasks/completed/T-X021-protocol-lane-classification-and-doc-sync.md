---
id: T-X021
domain: cross
title: Classify protocol lanes and synchronize source versus docs
status: done
task_type: stabilization
priority: normal
parent_epic: T-X019
delivery_wave: wave-3
depends_on: [T-X020]
blocks: [T-X022, T-X023]
claimed_by: codex/t-x021-protocol-lanes
completed_date: 2026-08-10
adr_impact: [ADR-003, ADR-014]
verification_surface: packages/protocol source, ipc-protocol docs, and portal-engine message inventory review
linked_debt: []
linked_adr: [ADR-003, ADR-005, ADR-006, ADR-007, ADR-014]
created: 2026-05-20
updated: 2026-08-10
---

# T-X021: Protocol Lane Classification and Doc Sync

Turn the current message contract into an explicit set of lanes so bootstrap,
deltas, input relay, and telemetry are described the same way in code and docs.

## Result

- Added compile-time-exhaustive lane and direction maps for all 15 active
  portal/engine message types.
- Added the active but previously undeclared `INPUT_WHEEL` and
  `ENGINE_RENDER_DEBUG` messages to the canonical protocol unions.
- Typed the portal's outbound bridge as `PortalToEngineMessage` and typed the
  engine's performance/debug emitters from `@civ/protocol`.
- Replaced page-local `HEX_CLICKED` copies with one canonical payload guard.
- Routed runtime direction checks through the canonical protocol inventory,
  removing separately maintained message-name lists.
- Added a lane-aware reconnect queue that retains only the latest bootstrap and
  drops stale input and visual-delta messages while the engine is disconnected.
- Rewrote the IPC architecture reference around bootstrap, visual-delta,
  input-relay, and telemetry lanes, with a complete active-message inventory.

Deep payload validation, source/origin hardening, and normalized readiness/perf
handling remain intentionally assigned to T-X023 and T-X024.

## Scope

- Inventory the active protocol messages and classify them into bootstrap,
  visual delta, input relay, and telemetry lanes
- Make `packages/protocol/src/index.ts` the clear canonical source for the
  classification
- Synchronize `docs/architecture/ipc-protocol.md` to that source model
- Leave future delta expansion work with a cleaner contract boundary

## Acceptance Criteria

- [x] The active protocol has an explicit lane classification in source and docs
- [x] The docs follow protocol source rather than redefining it independently
- [x] Later message-expansion and validation tasks can reference the same lane
  terminology

## Verification

- Portal Vitest: 7 files, 26 tests passed
- Root monorepo typecheck passed
- Root portal/engine lint passed
- Engine production build passed
- Portal Webpack production build passed
- `git diff --check` passed
- Independent TypeScript and silent-failure reviews found no remaining
  actionable issue in T-X021 scope
