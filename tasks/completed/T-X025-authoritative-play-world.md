---
id: T-X025
domain: cross
title: Make GameState.map the authoritative live play world
status: done
task_type: foundation
priority: urgent
delivery_wave: wave-2
depends_on: [T-L162, T-X024]
blocks: []
claimed_by: codex/t-x025-authoritative-play-world
completed_date: 2026-08-10
adr_impact: [ADR-001, ADR-003, ADR-014]
verification_surface: portal store bootstrap, live scene projection, reset parity, authoritative-map regression tests
linked_debt: []
linked_adr: [ADR-001, ADR-003, ADR-014]
created: 2026-08-10
updated: 2026-08-10
---

# T-X025: Authoritative Play World

Remove the duplicate production world on `/play`. Generate one world snapshot,
bootstrap `GameState` from that exact snapshot, and ensure the live renderer,
selection, inspectors, overlays, and minimap project the current
`GameState.map`. Developer stage previews may remain explicitly isolated from
the production scene.

## Scope

- Create the portal game state and retained world-analysis snapshot from one
  generation pass
- Preserve the generated snapshot's actual width and height in `GameState`
- Build live scene tiles and dimensions from the current `GameState.map`
- Use `INIT_MAP` for the authoritative live scene and reserve
  `WORLDGEN_PREVIEW` for explicit stage inspection
- Include renderer-relevant map changes in the scene replacement fingerprint
- Add regression coverage proving reset, state, scene, and dimensions cannot
  drift onto separate worlds

## Result

- Added one portal setup path that generates the 16:10 play world once and
  bootstraps `GameState` from that exact snapshot.
- Corrected snapshot-backed state dimensions to preserve the real generated
  width and height rather than assuming a square map.
- Retained worldgen diagnostics for tooling while replacing their map field
  with the current `GameState.map` for every live scene projection; mismatched
  topology or worldgen metadata now fails explicitly.
- Switched normal `/play` bootstraps to `INIT_MAP` and isolated
  `WORLDGEN_PREVIEW` to developer stage inspection without gameplay deltas.
- Added a structural map fingerprint that ignores delta-owned unit occupancy
  and visibility but replaces the scene for terrain, edge, yield, resource,
  ownership, improvement, or city changes.

## Out of Scope

- Replacing the static Civ-styled HUD
- New command or pending-decision behavior
- Save-file browser persistence
- Incremental map-tile delta messages

## Acceptance Criteria

- `/play` does not generate a second live world independently of the store
- The initial `GameState.map` is derived from the exact retained snapshot
- The renderer receives current game tiles rather than the retained baseline map
- Movement uses unit deltas without forcing map replacement, while terrain,
  ownership, city, improvement, resource, edge, or yield changes do
- Explicit stage inspection is marked and transported as a preview lane
- Portal, logic, protocol, and engine validation gates remain green

## Verification

- `@civ/logic`: 30 test files and 404 tests passed
- `@civ/portal`: 11 test files and 121 tests passed
- All workspace package typechecks and root lint passed
- Engine production build passed
- `git diff --check` passed
