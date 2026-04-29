---
id: T-E014
domain: engine
title: Add a reusable Sandbox map scenario registry for buffer and camera testing
status: done
priority: normal
completed_date: 2026-04-28
adr_impact: [ADR-005, ADR-007]
linked_debt: []
linked_adr: [ADR-005, ADR-007]
created: 2026-04-28
updated: 2026-04-28
---

# T-E014: Sandbox Scenario Registry

Added a deterministic Sandbox scenario registry with `all-desert`,
`large-island`, and `unit-stress-test` fixtures, each defined as full-scene
inputs with `width`, `height`, `mapData`, and `units`.

The registry now drives Sandbox scenario switching through the normal engine
scene path, which keeps terrain, visibility, clutter, and unit placement on the
same buffer-generation flow used by the renderer.
