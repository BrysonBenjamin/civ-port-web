---
id: T-L120
domain: logic
title: Resolve sink lakes and floodplains from the completed hydrology graph
status: todo
priority: high
depends_on: [T-L116, T-L119, T-X009]
blocks: []
claimed_by: null
linked_debt: []
linked_adr: [ADR-001, ADR-005, ADR-007, ADR-008]
created: 2026-05-10
updated: 2026-05-10
---

# T-L120: Directed Floodplains and Sink Lakes

Follow the finished river paths with a dedicated basin and floodplain pass so
inland sinks, lakes, and fertile valleys are resolved from the hydrology graph
instead of only from adjacency heuristics.

## Scope

- Improve sink detection and lake creation around trapped basins
- Decide when a basin lake should terminate a river versus continue as a lake
  outlet in later work
- Rebuild floodplain placement around completed river paths and local terrain
- Preserve legality on flat desert, plains, and grassland

## Acceptance Criteria

- Basin lakes arise from deliberate sink resolution instead of only a fallback
- Floodplains remain deterministic and legal
- River-fed fertile corridors cluster naturally around completed hydrology
  rather than random adjacency noise alone
