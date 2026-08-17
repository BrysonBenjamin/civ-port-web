---
id: T-L162
domain: logic
title: Bind compiled rules to bootstrap and deterministic save replay
status: done
task_type: foundation
priority: urgent
delivery_wave: wave-1
depends_on: [T-L161]
blocks: []
claimed_by: codex/t-l162-rules-runtime-replay
completed_date: 2026-08-10
adr_impact: [ADR-001, ADR-002, ADR-014]
verification_surface: compiled-pack game start plus versioned command-log save, restore, replay, and state-hash checks
linked_debt: []
linked_adr: [ADR-001, ADR-002, ADR-014]
created: 2026-08-10
updated: 2026-08-10
---

# T-L162: Pack-Backed Bootstrap, Save, and Replay

Close the first end-to-end Wave 1 gate by binding a compiled ruleset to a real
logic state, deriving the standard starting-unit profile from pack content, and
proving that a versioned command-log save restores to the same deterministic
state hash.

## Result

- Added a strict runtime binding that requires the six canonical yields and a
  complete standard-start profile, then projects unit definitions into the real
  logic bootstrap with hard errors for missing, mistyped, or unknown fields.
- Added immutable rules identity to pack-backed game states, including binding
  version, ruleset, ordered pack ids, and deterministic pack hash.
- Added the opt-in `@civ/logic/session` API above the frozen dispatcher with a
  complete immutable command log and deterministic canonical state hashes.
- Added version-1 saves containing rules identity, canonical worldgen recipe,
  full commands, and the expected state hash; no state snapshot is trusted.
- Added strict deserialization for every command variant and restore-by-replay
  with rules and final-state hash rejection paths.
- Kept the session API on a package subpath so normal portal and engine imports
  do not pull the compiler/save surface into their core logic bundle.
- Recorded incremental/checkpointed state hashing as a pre-production scaling
  follow-up before sessions become the default large-map portal path.

## Scope

- Add immutable ruleset identity metadata to pack-backed `GameState` instances
- Resolve the standard starting-unit profile and unit runtime templates from
  compiled content with hard runtime binding errors for incomplete data
- Add a deterministic `GameSession` wrapper without modifying the frozen
  command dispatcher
- Add a strict, versioned save envelope containing canonical worldgen input,
  full command history, rules identity, and the expected final state hash
- Restore saves by replaying commands against the supplied compiled ruleset and
  reject rules-hash or resulting-state mismatches

## Out of Scope

- Executing the general rules DSL
- Migrating every existing logic registry to content packs
- Browser or cloud persistence adapters
- Save migrations beyond version 1

## Acceptance Criteria

- The official minimal pack starts a real deterministic game state
- Starting unit composition and stats are read from compiled content
- State and save metadata carry ruleset, pack order, and pack hash identity
- Save parsing rejects malformed commands and unknown properties
- Restore refuses a different ruleset or pack hash
- Save, restore, and independent replay produce the same state hash
- Existing logic callers and all prior tests remain compatible

## Verification

- `@civ/logic`: 29 files, 403 tests passed, including 9 new pack/session/save
  tests and all 9 golden worldgen fixtures
- `@civ/rules`: 2 files, 12 tests passed
- `@civ/content`: 1 file, 2 tests passed
- All workspace package typechecks and root lint passed
- Portal typecheck passed against its ES2017 target
- Engine production build passed
- Frozen offline lockfile validation passed for all workspace projects
- `git diff --check` passed
