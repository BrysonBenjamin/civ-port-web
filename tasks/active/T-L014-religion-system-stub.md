---
id: T-L014
domain: logic
title: Religion system stub
status: todo
priority: normal
depends_on: []
blocks: []
claimed_by: null
linked_debt: []
linked_adr: []
created: 2026-04-30
updated: 2026-04-30
---

# T-L014: Religion System Stub

Add a `Religion` entity type to `packages/logic/src/types.ts` (id, founder, tenets, spreadCount). No logic yet — just the type layer so portal can reference it.

## What to Do

1. Add `Religion` interface to `packages/logic/src/types.ts` with fields: `id`, `founder` (player id), `tenets: string[]`, `spreadCount: number`
2. Add `religions: Record<string, Religion>` to `GameState`
3. Export from `packages/logic/src/index.ts`

## Acceptance Criteria

- `GameState.religions` map compiles cleanly
- No runtime logic required — type scaffold only
