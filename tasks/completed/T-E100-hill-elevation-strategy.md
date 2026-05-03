---
id: T-E100
domain: engine
title: Architectural spike: hill elevation rendering strategy and elevation-data plumbing
status: done
priority: high
completed_date: 2026-04-30
adr_impact: [ADR-005, ADR-006, ADR-007, ADR-011]
linked_debt: []
linked_adr: [ADR-005, ADR-006, ADR-007, ADR-011]
created: 2026-04-30
updated: 2026-04-30
---

# T-E100: Hill Elevation Rendering Strategy Spike

Documented the hill-elevation decision in `ADR-011`, chose TSL vertex
displacement on the shared instanced hex prism as the long-term strategy, and
scaffolded the end-to-end elevation lane through `@civ/types`,
`@civ/protocol`, `@civ/math`, and `TileGrid.tsx`.

**Result:** the engine now carries typed per-tile elevation data without
changing current hill visuals, and `T-E101` is the explicit follow-on task for
visible hill shaping and hill-aware normal work.
