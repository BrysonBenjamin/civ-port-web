---
id: T-L154
domain: logic
title: EPIC: Stabilize logic as the source of renderable truth
status: done
task_type: epic
priority: high
depends_on: []
blocks: []
claimed_by: claude/plan-epic-architecture-6rKAs
linked_debt: []
linked_adr: [ADR-001, ADR-002, ADR-003, ADR-011, ADR-013, ADR-014]
created: 2026-05-20
updated: 2026-05-20
---

# T-L154: EPIC — Logic as Renderable Truth

This epic covers the Phase 3 logic work that most directly supports parallel
visual and integration development. It is intentionally not "finish all logic."
It is "make logic trustworthy as the thing the renderer and portal read from."

## Scope

- Remove remaining determinism hazards from the state transition layer
- Ensure event-driven mechanics are actually wired into real gameplay flow
- Reduce duplicate sources of truth across unit, tech, civic, and modifier
  registries
- Continue moving rule changes toward the modern modifier/event architecture
- Preserve snapshot clarity for portal and engine consumers

## Implementation Decomposition

- `T-L155` — move generated counters and transient IDs into `GameState`
  (`wave-4`, stabilization)
- `T-L156` — wire `setupEventBus()` into real portal and `/play` bootstrap
  paths (`wave-4`, stabilization)
- `T-L157` — emit missing runtime events from the state transitions that own
  city founding and combat outcomes (`wave-4`, stabilization)
- `T-L158` — unify duplicated runtime and content registries for units, tech,
  civics, and modifiers (`wave-4`, stabilization)
- `T-L159` — migrate remaining legacy `globalModifiers` paths toward the active
  modifier and event architecture (`wave-4`, stabilization)
- `T-L160` — add render-truth audit fixtures for protocol and engine consumers
  (`wave-4`, stabilization)

## Acceptance Criteria

- Core gameplay flows produce deterministic IDs and replay-safe state
- Built-in event listeners have real runtime emitters behind them
- The portal and engine can trust logic snapshots as canonical scene inputs
- The number of competing runtime/content sources of truth is materially reduced
