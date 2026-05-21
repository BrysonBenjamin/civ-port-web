---
id: T-E103
domain: engine
title: Add instanced 3D resource rendering for map resources
status: blocked
task_type: coverage
priority: high
parent_epic: T-E122
delivery_wave: wave-2
depends_on: [T-X012]
blocks: []
claimed_by: null
verification_surface: sandbox resource coverage fixtures and mixed-content settlement scenes
linked_debt: []
linked_adr: [ADR-005, ADR-006, ADR-007]
created: 2026-04-30
updated: 2026-05-20
---

# T-E103: Resource Model Instancing

Create a dedicated resource-rendering pass so tiles can display strategic,
bonus, and luxury resources with instanced 3D models.

## Blocked By

`T-X012` is now the active source of truth for the split terrain / relief /
feature / resource contract. Resource model mapping should wait for that
cross-package rollout to finish so renderer coverage does not fork the schema.

## Scope

- Add `ResourceAssetInstanced.tsx`
- Extend `AssetManifest` with a `models.resources` section
- Render land, water, and special-case variants such as land/sea oil without
  introducing per-resource bespoke renderer components
- Keep placement and scale compatible with hill elevation and feature meshes

## Relevant Files

- `apps/engine/src/FeatureAssetInstanced.tsx`
- `apps/engine/src/ClutterInstanced.tsx`
- `packages/assets/src/index.ts`
- `packages/types/src/index.ts`
- `packages/protocol/src/index.ts`

## Acceptance Criteria

- Resource rendering is driven by shared tile/resource state, not ad hoc engine
  enums
- Resource instances batch by asset/material family
- Water resources place correctly on water tiles without colliding with future
  boat or reef rendering
- The system is ready for the exhaustive bonus / luxury / strategic resource set
