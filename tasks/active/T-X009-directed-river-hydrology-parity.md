---
id: T-X009
domain: cross
title: Reach directed river hydrology parity with Civ-style edge flow
status: in-progress
priority: high
depends_on: [T-X008, T-L115, T-L116, T-L117]
blocks: []
claimed_by: codex/t-x008-wrap-worldgen
linked_debt: []
linked_adr: [ADR-001, ADR-003, ADR-005, ADR-007, ADR-008]
created: 2026-05-10
updated: 2026-05-10
---

# T-X009: Directed River Hydrology Parity

Push the current vertex-based river worldgen from a topological approximation
to a directed hydrology system that more closely matches Civ-style river flow:
rainfall-biased upland sources, downhill edge-to-edge routing, no-loop flow,
bend control, confluences, sink lakes, and floodplain placement informed by
the resulting directed river graph.

## Scope

- Extend the river model from undirected `"river"` edge flags toward directed
  river segments with explicit upstream/downstream interpretation
- Rework source scoring around rainfall/moisture plus highland uplift instead
  of mostly inland-distance and relief heuristics
- Add hard river-shape rules for loop prevention, source spacing, and
  anti-switchback routing
- Improve sink handling so trapped basins become lakes through a deliberate
  hydrology pass instead of only an edge-case fallback
- Make floodplain placement depend on the hydrology graph, not only adjacency
  to any river edge

## Acceptance Criteria

- River edge state preserves a deterministic notion of flow direction
- Source selection prefers rainy uplands while remaining deterministic per seed
- River paths cannot form loops and strongly avoid U-turn artifacts
- Rivers merge legally at confluences and terminate at coast, ocean, outlet,
  or basin lakes
- Floodplains derive from the finished river network and remain legal on flat
  fertile terrain only
- Engine and portal debug surfaces can inspect or visualize the richer river
  state during balancing
