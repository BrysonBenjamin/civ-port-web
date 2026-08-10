---
id: T-P034
domain: portal
title: Wire play canvas picking to live selection
status: done
task_type: feature
priority: urgent
delivery_wave: wave-2
depends_on: [T-X025]
blocks: []
claimed_by: codex/t-p034-play-canvas-selection
completed_date: 2026-08-10
adr_impact: [ADR-003, ADR-004, ADR-010]
verification_surface: deterministic hex-pick resolver, play message bridge, selection scene delta tests
linked_debt: []
linked_adr: [ADR-003, ADR-004, ADR-010]
created: 2026-08-10
updated: 2026-08-10
---

# T-P034: Play Canvas Selection

Turn the engine's validated `HEX_CLICKED` event into deterministic portal-owned
selection intent. The engine remains display-only; the Zustand logic bridge
decides whether the click selects a friendly or inspectable unit, cycles a
friendly stack, targets a tile for the active unit, or selects a city/empty
tile.

## Scope

- Add a pure store-owned hex-pick resolver
- Prefer active-player units with stable layer and id ordering
- Cycle deterministic friendly stacks on repeated picks
- Preserve an active player's selected unit when picking an empty or enemy
  target tile
- Select an enemy unit for inspection when no active unit is selected
- Select a city or empty tile by clearing a non-actionable unit selection
- Keep stage-preview clicks as inspector-only hex selection
- Route live `/play` `HEX_CLICKED` events through the new resolver

## Result

- Added a pure store-owned resolver with stable military, civilian, support,
  trade, then unit-id ordering.
- Added deterministic repeated-pick cycling for active-player unit stacks.
- Preserved the selected active unit for empty and enemy target picks so the
  existing command toolbar can validate movement and attacks.
- Added enemy inspection and city/empty-tile selection when no active unit is
  driving target intent; invalid renderer coordinates leave selection intact.
- Routed live engine clicks through `pickHex()` while stage-preview clicks use
  a separate page-local inspector hex and cannot alter gameplay selection.

## Out of Scope

- Right-click command dispatch or path previews
- Unit cycling keyboard shortcuts
- Multi-select
- HUD replacement

## Acceptance Criteria

- A canvas click on a friendly unit selects it and sends the existing selection
  delta to the engine
- Repeated clicks cycle a stacked friendly hex deterministically
- A selected active unit remains selected when a target hex is clicked
- Enemy, city, empty, invalid, and stage-preview picks have explicit tests
- No command or game-state mutation occurs inside the renderer

## Verification

- `@civ/portal`: 12 test files and 127 tests passed
- Portal typecheck and lint passed
- `git diff --check` passed
