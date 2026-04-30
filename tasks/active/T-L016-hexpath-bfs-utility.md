---
id: T-L016
domain: logic
title: HexPath BFS utility
status: todo
priority: low
depends_on: []
blocks: []
claimed_by: null
linked_debt: []
linked_adr: []
created: 2026-04-30
updated: 2026-04-30
---

# T-L016: HexPath BFS Utility

Add `hexPath(start: HexId, end: HexId, costFn: (h: HexId) => number): HexId[]` to `utils/hexMath.ts`. Used by unit movement validation and AI pathfinding.

## What to Do

1. Implement Dijkstra/BFS in `packages/logic/src/utils/hexMath.ts` using existing `hexNeighbours` and `HexId` utilities
2. Accept a `costFn` so callers can weight by terrain
3. Return `[]` if `end` is unreachable
4. Export from `packages/logic/src/index.ts`

## Acceptance Criteria

- Returns shortest path respecting terrain costs
- Returns `[]` if end is unreachable
- No `Math.random()` — deterministic output
- Unit test covering basic path and unreachable case
