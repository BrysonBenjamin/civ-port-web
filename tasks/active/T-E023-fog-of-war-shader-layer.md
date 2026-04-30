---
id: T-E023
domain: engine
title: Fog of war shader layer
status: todo
priority: normal
depends_on: []
blocks: []
claimed_by: null
linked_debt: []
linked_adr: [ADR-005, ADR-006]
created: 2026-04-30
updated: 2026-04-30
---

# T-E023: Fog of War Shader Layer

Add a TSL overlay material to `TileGrid.tsx` that darkens tiles where `visibility === 0` (unexplored) and applies subtle desaturation for `visibility === 1` (seen but not current).

## What to Do

1. In `TileGrid.tsx`, read the visibility field (float index 5) from the map buffer storage
2. Build a TSL `select()` node: `visibility === 0` → dark overlay, `visibility === 1` → desaturated, `visibility === 2` → full color
3. Compose with existing terrain color output via TSL `mix()` nodes

## Notes

T-E007 (buffer expansion) added the visibility field to the buffer. That task is complete, so this is unblocked.

## Acceptance Criteria

- Unexplored tiles (`visibility === 0`) are visibly darkened
- Seen-but-not-current tiles (`visibility === 1`) are desaturated
- Current-vision tiles (`visibility === 2`) render at full color
- No GLSL — TSL only
