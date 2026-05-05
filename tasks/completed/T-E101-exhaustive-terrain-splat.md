---
id: T-E101
domain: engine
title: Expand terrain surfacing to exhaustive biome splats and hill-aware normals
status: done
priority: high
completed_date: 2026-04-30
linked_debt: []
linked_adr: [ADR-005, ADR-006, ADR-007, ADR-011]
created: 2026-04-30
updated: 2026-04-30
---

# T-E101: Exhaustive Terrain Splat & Hill-Aware Normal Mapping

Expanded the engine terrain material path from a grass-vs-rock prototype into a
biome-aware splat stack with dedicated treatment for `grassland`, `plains`,
`desert`, `tundra`, `snow`, and `ocean`, plus an explicit render-side
`coast` presentation heuristic for shallow ocean tiles until the shared
taxonomy grows a first-class coast value.

Hill rendering now consumes the elevation lane selected in `T-E100`, using TSL
vertex displacement on the shared instanced hex prism so cliff shading, biome
textures, and hill shaping stay on the same material path.
