---
id: T-E024
domain: engine
title: Terrain transition blending
status: todo
priority: low
depends_on: []
blocks: []
claimed_by: null
linked_debt: []
linked_adr: [ADR-005, ADR-006]
created: 2026-04-30
updated: 2026-04-30
---

# T-E024: Terrain Transition Blending

Soften hard edges between different terrain types using a TSL `mix()` node that blends textures based on neighbor terrain IDs sampled from the buffer storage.

## What to Do

1. In `TileGrid.tsx`, sample neighbor terrain IDs from the buffer storage using `instanceIndex` + neighbour offsets
2. Compute a blend weight based on terrain type difference
3. Apply `mix()` in TSL to soften the edge between terrain materials
4. No new buffer fields required

## Acceptance Criteria

- Visually smooth transitions at terrain boundaries
- No new buffer fields required
- No GLSL — TSL node graph only
