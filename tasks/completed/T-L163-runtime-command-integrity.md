---
id: T-L163
domain: logic
title: Enforce runtime command, production, and combat integrity
status: done
task_type: bugfix
priority: urgent
delivery_wave: wave-2
depends_on: [T-P036]
blocks: []
claimed_by: codex/t-l163-runtime-command-integrity
completed_date: 2026-08-10
adr_impact: [ADR-001, ADR-002, ADR-010, ADR-014]
verification_surface: logic ownership, production, occupancy, and replay tests
linked_debt: []
linked_adr: [ADR-001, ADR-002, ADR-010, ADR-014]
created: 2026-08-10
updated: 2026-08-10
---

# T-L163: Runtime Command Integrity

Close the correctness gaps exposed by the live Wave 2 decision surfaces. Keep
implicit command ownership pinned to the active player, reconcile prefixed
content-catalog unit IDs with runtime unit templates, preserve completed
production when no spawn slot exists, and keep combat entities, tile occupancy,
and layer slots atomically synchronized.

## Scope

- Reject unit-tag, policy, and district commands targeting a non-active player
- Normalize catalog unit IDs to canonical runtime IDs
- Derive runtime templates for every queueable unit blueprint while preserving
  richer core templates
- Retain a completed unit at the queue head while its spawn layer is blocked
- Spawn the retained unit deterministically once a legal slot opens
- Remove destroyed units from both `Tile.unitIds` and `unitSlots`
- Advance a surviving melee attacker into a defeated target's legal slot
- Consume a surviving attacker's movement/action for the turn
- Add invariant and replay coverage for each corrected path

## Acceptance Criteria

- Commands cannot mutate another player's units, policies, cities, or districts
  during the active player's turn
- Unit choices queued from `UNIT_*` catalog IDs complete into real runtime units
- No completed unit disappears because all adjacent layer slots are occupied
- Combat preserves the `units` / `map.unitIds` / `unitSlots` same-set invariant
- Ranged attackers do not advance and melee attackers only advance into a free
  matching layer
- Logic tests, typecheck, lint, and deterministic session replay remain green

## Out of Scope

- AI turn automation
- Technology, resource, or district prerequisites for production
- City combat, ranged line of sight, promotions, and zone of control
- Multi-attack promotion rules beyond the current movement-as-action model

## Result

- Added active-player ownership validation for unit tags, policy swaps, and
  district placement attribution.
- Added one catalog-to-runtime unit resolver that accepts prefixed or canonical
  IDs, preserves richer core templates, derives the rest of the unit catalog,
  maps stacking layers, and derives ranged/resource/modifier/charge tags.
- Canonicalized queued unit IDs and made every queueable unit blueprint
  spawnable through the production system.
- Changed blocked and unknown completed unit production from destructive dequeue
  to a completed queue head that retries deterministically on later turns.
- Made combat destruction remove both participants from tile and slot indexes,
  consumed surviving attacker movement, kept ranged attackers stationary, and
  advanced surviving melee attackers only into a vacant matching layer.
- Added same-set occupancy assertions plus catalog, ownership, blocked-spawn,
  unblocked-retry, melee, ranged, and mutual-destruction coverage.

## Verification

- `@civ/logic`: 33 test files and 419 tests passed
- Pack-backed save/restore/replay tests remained green
- `@civ/portal`: 15 test files and 137 tests passed
- Full-workspace typecheck passed
- Repository lint passed
- `git diff --check` passed
