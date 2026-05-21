---
id: T-E141
domain: engine
title: Add manifest-driven QA hooks for readability, coverage, and fixture review
status: todo
task_type: foundation
priority: normal
parent_epic: T-E124
delivery_wave: wave-1
depends_on: [T-E132, T-E134, T-E137, T-E139]
blocks: []
claimed_by: null
verification_surface: visual pack manifest helpers, sandbox review routes, and comparison-capture harness outputs
linked_debt: []
linked_adr: [ADR-003, ADR-005, ADR-006, ADR-007]
created: 2026-05-20
updated: 2026-05-20
---

# T-E141: Manifest-Driven QA Hooks

Make the visual-pack manifest useful to QA and review tooling instead of only
to render-profile selection.

## Scope

- Expose coverage and support-tier helpers that readability, coverage, and
  fixture tasks can consume
- Tie the helpers to the supported pack taxonomy instead of inventing parallel
  QA metadata
- Reuse the shared fixture matrix and capture harness so review tasks are
  manifest-aware by default
- Keep the hooks lightweight enough for manual review surfaces and future
  automation

## Relevant Files

- `packages/assets/src/visualPacks.ts`
- `tasks/active/T-E132-shared-fixture-matrix-foundation.md`
- `tasks/active/T-E134-pack-comparison-capture-harness.md`

## Acceptance Criteria

- Pack coverage and support semantics are queryable from shared review tooling
- Readability and coverage tasks consume the same pack metadata instead of
  maintaining parallel lists
- The QA hooks remain aligned to the manifest contract rather than shadowing it

