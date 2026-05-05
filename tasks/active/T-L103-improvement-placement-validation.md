---
id: T-L103
domain: logic
title: Unify and harden improvement placement validation
status: blocked
priority: high
depends_on: [T-L101]
blocks: [T-E105]
claimed_by: null
linked_debt: []
linked_adr: [ADR-001, ADR-002]
created: 2026-04-30
updated: 2026-04-30
---

# T-L103: Improvement Placement Validation

Harden geographical placement rules for improvements and remove the current
validation drift between `BUILD_IMPROVEMENT` and `IMPROVE_TILE`.

## Blocked By

`T-L101` must settle the expanded improvement/resource/terrain taxonomy first.

## Scope

- Extract a shared validator so `buildImprovement.ts` and `improveTile.ts`
  enforce the same terrain, feature, and resource rules
- Add rule coverage for farms, mines, camps, pastures, fishing boats, and other
  supported improvements
- Resolve how coast-only improvements work if coast remains a presentation layer
  rather than a first-class terrain type

## Relevant Files

- `packages/logic/src/actions/handlers/buildImprovement.ts`
- `packages/logic/src/actions/handlers/improveTile.ts`
- `packages/logic/src/types.ts`
- `packages/logic/src/utils/`

## Acceptance Criteria

- Improvement placement rules live in one shared validator path
- Both action handlers use the shared validator
- Tests cover resource-specific and terrain-specific edge cases

