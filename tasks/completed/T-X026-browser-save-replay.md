---
id: T-X026
domain: cross
title: Add deterministic browser save and replay restore
status: done
task_type: feature
priority: urgent
delivery_wave: wave-2
depends_on: [T-X022, T-X025, T-L162, T-L163]
blocks: []
claimed_by: codex/t-x026-browser-save-replay
completed_date: 2026-08-10
adr_impact: [ADR-001, ADR-003, ADR-004, ADR-014]
verification_surface: logic session migration, portal store replay, live browser save slot
linked_debt: []
linked_adr: [ADR-001, ADR-003, ADR-004, ADR-014]
created: 2026-08-10
updated: 2026-08-10
---

# T-X026: Browser Save and Replay Restore

Promote the Wave 1 replay session into the authoritative non-square `/play`
world, persist exact map dimensions in a backward-compatible save envelope,
and expose one local browser save slot that restores by deterministic command
replay rather than trusting a serialized state blob.

## Scope

- Version the session/save initial configuration with exact map dimensions
- Migrate valid version-1 square saves into the version-2 contract
- Bootstrap sessions from an exact supplied generated-world snapshot
- Route every portal command through the complete session command log
- Save and restore the live portal game through deterministic replay
- Regenerate matching retained world analysis after restore
- Add a compact local browser save slot to the live HUD
- Verify restored state, hash, dimensions, and scene-update compatibility

## Acceptance Criteria

- A 26x16 live world saves and restores to the identical state hash
- Save files contain no authoritative state blob
- Valid version-1 saves remain restorable with inferred square dimensions
- Invalid dimensions, corrupt JSON, rules drift, or hash drift fail closed
- A failed restore leaves the current live game unchanged
- Restoring clears stale selection and replaces the authoritative store once
- Browser save controls survive a page reload through local storage
- Logic and portal tests, workspace typecheck, lint, and live browser QA pass

## Out of Scope

- Cloud saves, accounts, multiple named slots, and cross-device sync
- Checkpoints or incremental state hashing for very long command logs
- File-system import/export UX
- New renderer delta message types

## Result

- Versioned sessions and saves to v2 with bounded exact map dimensions while
  keeping the canonical state-hash algorithm at v1 for legacy replay parity.
- Added strict v1 save migration that infers square dimensions, rejects unsafe
  bounds, and still requires the replayed hash to match.
- Added exact generated-snapshot session bootstrap and deterministic rectangular
  world regeneration for restore.
- Made the portal store own a full `GameSession`, route every live command into
  its uncapped log, and replace state plus retained world analysis atomically on
  successful restore while leaving the current game untouched on failure.
- Added a compact, player-facing local browser slot with save/load feedback and
  reload persistence.
- Reused the existing bounded unit, selection, and visibility scene lanes;
  browser QA observed visibility deltas on both turn advance and replay restore.

## Verification

- `@civ/logic`: 33 test files and 421 tests passed
- `@civ/portal`: 15 test files and 141 tests passed
- Full-workspace typecheck passed
- Repository lint passed
- Live `/play` save, turn advance, load, renderer readiness, and page-reload
  persistence passed with no application console errors
- `git diff --check` passed
