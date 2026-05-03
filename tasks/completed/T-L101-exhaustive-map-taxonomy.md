---
id: T-L101
domain: logic
title: Expand shared terrain, feature, resource, and improvement taxonomy
status: done
priority: high
completed_date: 2026-04-30
adr_impact: [ADR-001, ADR-002, ADR-005, ADR-007]
linked_debt: []
linked_adr: [ADR-001, ADR-002]
created: 2026-04-30
updated: 2026-04-30
---

# T-L101: Type Definitions for Exhaustive Maps

Established the shared taxonomy in `@civ/types` so terrain, feature, resource,
and improvement state now flow through one contract across logic, protocol,
math, portal, and engine consumers.

## Result

- Added first-class shared unions for `coast`, the missing terrain features,
  exhaustive bonus/strategic/luxury resources, and the expanded improvement set
- Standardized shared `Tile` shape on rich `improvement` objects plus optional
  `resource` typing, removing the previous logic-vs-shared drift
- Re-exported the shared taxonomy through `@civ/logic` and updated resource
  ledgers to use `StrategicResourceType`
- Added shared terrain/resource helpers such as `isWaterTerrain()` and
  `RESOURCE_CATEGORY_BY_TYPE`
- Updated buffer math, terrain palettes, portal colors, and engine sandbox
  consumers so the new shared contract compiles end-to-end

## Verification

- `pnpm --filter @civ/types typecheck`
- `pnpm --filter @civ/math typecheck`
- `pnpm --filter @civ/logic typecheck`
- `pnpm --filter @civ/engine typecheck`
- `pnpm --filter @civ/logic test`
