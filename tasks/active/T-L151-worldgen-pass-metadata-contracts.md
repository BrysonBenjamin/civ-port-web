---
id: T-L151
domain: logic
title: Promote worldgen passes to named contracts with metadata and dependencies
status: todo
priority: normal
depends_on: []
blocks: [T-X013]
claimed_by: null
linked_debt: []
linked_adr: [ADR-001, ADR-005, ADR-007]
created: 2026-05-16
updated: 2026-05-16
---

# T-L151: Named Worldgen Pass Contracts

The repo already has a minimal `WorldgenPass<TDraft>` function type in
`packages/logic/src/worldgen/pipeline.ts`, but the real execution order and
stage identity still live implicitly inside `state/initial.ts`.

## Scope

- Replace bare pass arrays with pass descriptors that carry stable ids, stage
  affinity, and dependency/order metadata
- Move the canonical pass list out of the bootstrap implementation details and
  into a worldgen-owned module
- Make isolated pass testing easier by exposing a pass-level execution helper
  that does not require a full snapshot call
- Keep stage capture and current snapshot behavior compatible while the pass
  contracts become explicit

## Relevant Files

- `packages/logic/src/worldgen/pipeline.ts`
- `packages/logic/src/state/initial.ts`
- `packages/logic/src/worldgen/types.ts`
- `packages/logic/tests/worldgenInternalSplit.test.ts`

## Acceptance Criteria

- Every worldgen pass has a stable identity beyond its function position in an
  array
- The pass registry makes ordering and stage ownership explicit
- Adding a future pass no longer requires editing opaque inlined sequencing in
  `state/initial.ts`
