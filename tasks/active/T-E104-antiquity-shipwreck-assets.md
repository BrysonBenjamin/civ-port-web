---
id: T-E104
domain: engine
title: Add antiquity site and shipwreck visual markers
status: blocked
task_type: coverage
priority: normal
parent_epic: T-E122
delivery_wave: wave-2
depends_on: [T-E103, T-X012]
blocks: []
claimed_by: null
verification_surface: sandbox archaeology marker fixtures for land and water tiles once shared unlock and visibility state exists
linked_debt: []
linked_adr: [ADR-003, ADR-005, ADR-006, ADR-007]
created: 2026-04-30
updated: 2026-05-20
---

# T-E104: Antiquity Sites & Shipwreck Assets

Add late-game archaeological site markers for land and water tiles without
hardcoding civic logic into the engine.

## Blocked By

The marker path still depends on shared taxonomy cleanup in `T-X012`, the
resource/marker rendering foundation in `T-E103`, and a generic unlock or
visibility signal from shared state once one exists.

## Scope

- Add instanced land dig-site markers and water shipwreck markers
- Hide them by default and reveal them only when shared state says the owning
  player can see archaeology sites
- Provide sandbox fixtures for both land and water variants

## Relevant Files

- `apps/engine/src/FeatureAssetInstanced.tsx`
- `apps/engine/src/environments/sandbox/scenarios/index.ts`
- `packages/protocol/src/index.ts`
- `packages/types/src/index.ts`

## Acceptance Criteria

- Both marker families render through an instanced path
- Visibility is driven by shared state rather than engine-only civic checks
- Water placement respects the ocean / coast presentation rules in the terrain
  pipeline
