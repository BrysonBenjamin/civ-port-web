---
id: T-P015
domain: portal
title: Minimap component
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

# T-P015: Minimap Component

Render a small top-down map of the hex grid using a `<canvas>` element (not Three.js). Tiles colored by terrain type.

## What to Do

1. Create `apps/portal/src/components/Minimap.tsx` using a `<canvas>` ref
2. Draw hex tiles as colored rectangles/circles keyed to terrain type
3. Update canvas when map data in the store changes
4. Wire click handler to send a camera pan command to the engine via IPC

## Acceptance Criteria

- Renders at fixed 200×120 px
- Tiles colored by terrain type (palette from `@civ/assets` or inline fallback)
- Updates when map data changes
- Clicking a minimap position pans the engine camera via IPC `postMessage`
