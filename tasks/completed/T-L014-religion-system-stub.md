---
id: T-L014
domain: logic
title: Religion system stub
status: done
priority: normal
depends_on: []
blocks: []
claimed_by: codex/t-l012-t-l013-t-p012
completed_date: 2026-05-04
adr_impact: [ADR-001]
linked_debt: []
linked_adr: []
created: 2026-05-03
updated: 2026-05-04
---

# T-L014: Religion System Stub

Add a `Religion` entity type to `packages/logic/src/types.ts` so the portal and
future logic systems can reference a canonical religion layer.

## What to Do

1. Define a `Religion` type with at least `id`, `founder`, `tenets`, and
   `spreadCount`
2. Add `GameState.religions` with a strictly typed collection shape
3. Thread the new type through public exports so consumers compile cleanly

## Acceptance Criteria

- `Religion` exists in the canonical logic type layer
- `GameState.religions` compiles cleanly
- No simulation logic is required yet beyond the type scaffold
