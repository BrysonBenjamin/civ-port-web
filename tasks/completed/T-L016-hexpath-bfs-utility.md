---
id: T-L016
domain: logic
title: HexPath BFS utility
status: done
priority: low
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

# T-L016: HexPath BFS Utility

Add a reusable `hexPath(start, end, costFn)` helper to
`packages/logic/src/utils/hexMath.ts` for movement validation and future AI
pathfinding.

## What to Do

1. Add `hexPath(start: HexId, end: HexId, costFn: (h: HexId) => number): HexId[]`
   to `packages/logic/src/utils/hexMath.ts`
2. Use breadth-first expansion with cost-aware filtering suitable for current
   movement needs
3. Return `[]` when the destination is unreachable
4. Add focused tests for a shortest-path case and an unreachable case

## Acceptance Criteria

- Returns the shortest reachable path under the provided terrain costs
- Returns `[]` when no route exists
- Lives in the shared hex-math utility layer rather than inlining pathfinding
  into an action handler
