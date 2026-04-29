---
id: T-E012
domain: engine
title: Add Studio overlay toggles for normalWorld and positionWorld debug views
status: done
priority: normal
completed_date: 2026-04-28
adr_impact: [ADR-005, ADR-006]
linked_debt: []
linked_adr: [ADR-005, ADR-006]
created: 2026-04-28
updated: 2026-04-28
---

# T-E012: Studio Visual Debugger Overlays

Added a Studio-only debug-view selector that swaps `TileGrid`'s visible
`colorNode` between terrain color, `normalWorld`, and `positionWorld`.

The selector lives in the Studio Leva panel and routes through the normal
`TileGrid` material path, which keeps the debug views isolated to Studio
without introducing alternate shader stacks for Sandbox or Production.
