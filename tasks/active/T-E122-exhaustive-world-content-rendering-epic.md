---
id: T-E122
domain: engine
title: EPIC: Achieve exhaustive world content rendering coverage
status: blocked
task_type: epic
priority: high
depends_on: [T-X012]
blocks: []
claimed_by: null
linked_debt: []
linked_adr: [ADR-005, ADR-006, ADR-007]
created: 2026-05-20
updated: 2026-05-20
---

# T-E122: EPIC — Exhaustive World Content Rendering Coverage

This epic covers the engine-side goal of rendering the full gameplay-relevant
map surface instead of only the current subset of features, resources, and
improvements.

## Why This Exists

We are still in Phase 1 because engine visual coverage is incomplete. The
active queue already shows this directly:

- `T-E102` feature instancing is blocked
- `T-E103` resource model instancing is blocked
- `T-E105` improvement mesh integration is blocked
- `T-E106` yield/resource billboards is still active

Until this surface is broadly covered, the engine remains visually partial even
if the terrain base look is strong.

This epic is intentionally coverage-focused. Renderer architecture and
multi-pack scalability belong to the companion epic `T-E124`.

## Scope

- Expand feature rendering to the intended shared feature taxonomy
- Add broad resource rendering coverage for strategic, bonus, luxury, and
  special-case water resources
- Render player-built improvements with explicit suppression / coexistence rules
- Improve city-center, district-proxy, and tile-state cues where they materially
  increase play readability
- Keep batching, placement, and render-profile compatibility intact

## Implementation Decomposition

- `T-E102` — feature rendering coverage, retained as the existing fold-in task
- `T-E103` — resource rendering coverage, retained as the existing fold-in task
- `T-E105` — improvement rendering coverage, retained as the existing fold-in
  task
- `T-E106` — billboard overlay coverage, retained as the existing fold-in task
- `T-E130` — add bounded city-center and district-proxy cues for gameplay
  readability (`wave-2`, coverage)
- `T-E131` — build the mixed-content coverage gallery proving coexistence
  across features, resources, improvements, and settlement cues (`wave-2`,
  foundation)

## Acceptance Criteria

- The engine can display the full intended gameplay map-content surface from
  shared tile and unit state
- Rendering coverage is driven by shared contracts, not engine-only enums
- Feature, resource, and improvement placement behave predictably together
- Sandbox galleries exist for manual audit of content coverage

## Current Blockers

- Shared feature / resource / improvement taxonomy still needs final
  stabilization in the active `T-X012` rollout
- Some coexistence and validation rules are still duplicated or incomplete on
  the simulation side
