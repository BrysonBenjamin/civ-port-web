---
id: T-E119
domain: engine
title: Add a city border visual sandbox scenario
status: done
priority: normal
depends_on: []
blocks: []
claimed_by: civ-port-web@HEAD
completed_date: 2026-05-18
adr_impact: [ADR-003, ADR-007]
linked_debt: []
linked_adr: [ADR-003, ADR-007]
created: 2026-05-17
updated: 2026-05-18
---

# T-E119: City Border Visual Sandbox

Add a dedicated engine sandbox scenario for iterating on city-border visuals
without widening portal IPC or coupling the renderer to live gameplay ownership.

## Result

Added an engine-only `cityBorderOverlay` scene field, a shared
`CityBorderOverlay` renderer, and a dedicated `City Border Visual Sandbox`
scenario in the engine sandbox.

The sandbox fixture uses the bounded 9-hex small-grown-city footprint from the
task spec, renders only the perimeter strips derived from `territoryHexIds`,
and exposes live color, stroke, and glow controls through a dedicated Leva
group.

To keep the sandbox usable when switching between large and small fixtures, the
shared viewport now reapplies non-standardized orbit camera presets on scenario
changes instead of inheriting the previous scene's framing.

## Scope

- Add a sandbox-only city border overlay configuration to `EngineSceneData`
- Render a player-colored perimeter stroke plus glow from a fixed territory set
- Add a dedicated sandbox scenario with a scoped scenic fixture for visual review
- Keep v1 perimeter-only, fixed-footprint, and intended for visual testing
  rather than live gameplay ownership

## Acceptance Criteria

- The sandbox selector exposes a `City Border Visual Sandbox` scenario
- The visual fixture uses the fixed 9-hex territory footprint from the task spec
- The border renderer emits only perimeter strips, never internal shared edges
- Player color and glow controls update the overlay live in the sandbox
- `/play`, `@civ/protocol`, and portal IPC remain unchanged

## Verification

- `pnpm --filter @civ/engine typecheck`
- `pnpm --filter @civ/engine build`
- Opened the engine sandbox in a fresh browser session, switched to
  `City Border Visual Sandbox`, and confirmed the dedicated scenario and
  control group render without touching portal IPC
- Switched the sandbox color preset from `Civ Blue` to `Empire Red` and
  confirmed the scenario controls update live
