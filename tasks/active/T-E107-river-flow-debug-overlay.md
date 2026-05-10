---
id: T-E107
domain: engine
title: Visualize river flow, sources, and sink diagnostics in the sandbox
status: todo
priority: medium
depends_on: [T-X009]
blocks: []
claimed_by: null
linked_debt: []
linked_adr: [ADR-001, ADR-003, ADR-007]
created: 2026-05-10
updated: 2026-05-10
---

# T-E107: River Flow Debug Overlay

Expose the richer river worldgen signals in the engine sandbox so balancing the
hydrology system does not require guesswork. This should make it easy to see
sources, flow intent, merges, sink lakes, and likely failure cases.

## Scope

- Add optional debug rendering for river source vertices and termination points
- Visualize flow direction once the directed river contract exists
- Surface basin/lake diagnostics and local river quality metrics in the
  inspector or overlay

## Acceptance Criteria

- Sandbox users can inspect river source and termination diagnostics visually
- Flow direction becomes debuggable once the logic contract supports it
- The overlay remains optional and does not affect normal terrain rendering
