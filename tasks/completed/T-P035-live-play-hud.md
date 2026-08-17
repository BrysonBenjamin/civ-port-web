---
id: T-P035
domain: portal
title: Replace placeholder play HUD with live command surfaces
status: done
task_type: feature
priority: urgent
delivery_wave: wave-2
depends_on: [T-P034]
blocks: []
claimed_by: codex/t-p035-live-play-hud
completed_date: 2026-08-10
adr_impact: [ADR-003, ADR-004]
verification_surface: live HUD component tests plus play route integration
linked_debt: []
linked_adr: [ADR-003, ADR-004]
created: 2026-08-10
updated: 2026-08-10
---

# T-P035: Live Play HUD

Remove the decorative `/play` HUD whose turn, yields, city, minimap, and
production values are placeholders. Mount a map-first command layer backed by
`useGameStore`, reusing the existing functional unit toolbar, city detail panel,
and minimap.

## Scope

- Add a compact live top bar for active player, turn, era, yields, engine
  connection, and end-turn command
- Add live selected-unit and selected-tile summaries
- Mount the functional `UnitActionToolbar`, `CityDetailPanel`, and `Minimap`
- Expose technology and civic navigation from the live command bar
- Remove the placeholder `CivHUD` from the production `/play` route
- Add component coverage for state updates and command dispatch

## Result

- Replaced the production route's decorative `CivHUD` with a compact,
  map-first `LiveGameHud` subscribed to the authoritative store.
- Added live active-player, turn, era, Gold, Science, Culture, renderer status,
  selection, health, movement, and selected-tile readouts.
- Added typed End Turn dispatch and technology, civics, and portal navigation.
- Mounted the functional unit command toolbar, city detail panel, and minimap
  against current game state.
- Added component coverage for renderer status, live turn rotation, canvas unit
  selection, legal settler actions, city founding/detail presentation, and
  authoritative minimap mounting.

## Out of Scope

- Research-tree runtime binding
- Production-choice commands
- HUD visual parity polish
- Browser save management

## Acceptance Criteria

- No hardcoded turn, city, yield, minimap, or production value remains mounted
  on `/play`
- Canvas selection is visible in the live HUD and exposes legal unit actions
- End Turn dispatches through `useGameStore`
- The minimap draws `GameState.map`
- City detail appears only for a selected live city
- Portal test, typecheck, lint, and engine integration gates remain green

## Verification

- `@civ/portal`: 13 test files and 131 tests passed
- Portal typecheck and lint passed
- Local `/play` browser verification confirmed renderer readiness, map-first
  layout, live store values, and End Turn player rotation
- Browser console contained no application errors; only the existing Three.js
  `Clock` deprecation warning was present
- `git diff --check` passed
