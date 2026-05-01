---
id: T-E104
domain: engine
title: Add antiquity site and shipwreck visual markers
status: blocked
priority: normal
depends_on: [T-E103, T-L101]
blocks: []
claimed_by: null
linked_debt: []
linked_adr: [ADR-003, ADR-005, ADR-006, ADR-007]
created: 2026-04-30
updated: 2026-04-30
---

# T-E104: Antiquity Sites & Shipwreck Assets

Add late-game archaeological site markers for land and water tiles without
hardcoding civic logic into the engine.

## Blocked By

The engine has no archaeology marker path yet, and the current progression
model does not expose a `Natural History`-style unlock signal. This task should
consume a generic visibility or unlock flag from shared state once one exists.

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

