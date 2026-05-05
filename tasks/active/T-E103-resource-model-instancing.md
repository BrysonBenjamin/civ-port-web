---
id: T-E103
domain: engine
title: Add instanced 3D resource rendering for map resources
status: blocked
priority: high
depends_on: [T-L101]
blocks: []
claimed_by: null
linked_debt: []
linked_adr: [ADR-005, ADR-006, ADR-007]
created: 2026-04-30
updated: 2026-04-30
---

# T-E103: Resource Model Instancing

Create a dedicated resource-rendering pass so tiles can display strategic,
bonus, and luxury resources with instanced 3D models.

## Blocked By

There is no shared `ResourceType` coverage in `@civ/types` today beyond the
logic package's narrow strategic-resource union. `T-L101` must establish the
single source of truth before renderer-side model mapping is added.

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

