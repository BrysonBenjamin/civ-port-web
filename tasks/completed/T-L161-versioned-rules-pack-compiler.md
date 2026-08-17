---
id: T-L161
domain: logic
title: Introduce versioned rules-pack schema and strict compiler
status: done
task_type: foundation
priority: urgent
delivery_wave: wave-1
depends_on: [T-L158, T-L159, T-X024]
blocks: []
claimed_by: codex/t-l161-rules-pack-compiler
completed_date: 2026-08-10
adr_impact: [ADR-001, ADR-002, ADR-014]
verification_surface: deterministic rules-pack parsing, composition, reference validation, and minimal official content compilation
linked_debt: []
linked_adr: [ADR-001, ADR-002, ADR-014]
created: 2026-08-10
updated: 2026-08-10
---

# T-L161: Versioned Rules-Pack Compiler

Establish the first Wave 1 gameplay-content boundary: a JSON-safe, versioned
rules-pack schema and a deterministic compiler that refuses incomplete or
ambiguous content.

## Result

- Added `@civ/rules` with a version-1 JSON-safe pack schema covering the
  requirement, target, formula, effect, trigger, and phase DSL surfaces needed
  by later gameplay systems.
- Added strict normalization that rejects unknown properties, non-finite or
  executable values, cyclic structures, accessors, unsafe operation shapes,
  and excessive nesting or collection sizes.
- Added deterministic dependency-aware layer composition, explicit
  define/replace/remove behavior, hard reference and kind checks, prerequisite
  cycle detection, runtime identifier validation, immutable compiled indexes,
  source ownership, and a canonical FNV-1a identity hash.
- Added `@civ/content` and a file-backed minimal official pack with all six
  canonical yields plus an internally resolved unit, district, building,
  technology, civic, policy, and city-growth graph.
- Documented that this pack is a compiler fixture and does not displace the
  current `@civ/logic` runtime registries until the next migration gate.

## Scope

- Add a pure `@civ/rules` package with the version-1 pack schema and serializable
  requirement, target, formula, effect, trigger, and phase contracts
- Compose layered packs deterministically with explicit dependencies and strict
  define/replace/remove semantics
- Reject dependency cycles, missing or mismatched references, prerequisite
  cycles, unsupported runtime handler IDs, and malformed non-JSON input
- Produce a deterministic content hash and source ownership index
- Add `@civ/content` with a minimal official pack containing the six canonical
  yields and a small cross-referenced content graph

## Out of Scope

- Full Civilization VI content ingestion
- Runtime execution of the new DSL
- Save, restore, and replay integration
- Migrating existing `@civ/logic` registries onto the compiled pack

## Acceptance Criteria

- Pack input is validated deeply before compilation and unknown properties fail
- Pack ordering and hashes are stable regardless of caller input order
- Every dependency and content reference resolves or compilation fails
- Override operations fail when their targets do not exist or collide
- Unsupported requirement, selector, effect, event, phase, or RNG identifiers fail
- The minimal official content pack compiles for every supported ruleset
- Focused package tests, the complete logic suite, root typecheck, lint, and
  whitespace checks pass

## Verification

- `@civ/rules`: 2 files, 12 tests passed
- `@civ/content`: 1 file, 2 tests passed for all three supported rulesets
- `@civ/logic`: 28 files, 394 tests passed, including all 9 golden worldgen
  fixtures
- All workspace package typechecks and root lint passed
- Frozen offline lockfile validation passed for all workspace projects
- `git diff --check` passed
