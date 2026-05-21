---
id: T-E125
domain: engine
title: Build the pack-tier terrain readability audit matrix
status: todo
task_type: foundation
priority: high
parent_epic: T-E121
delivery_wave: wave-1
depends_on: [T-X017, T-X018]
blocks: [T-E126, T-E127, T-E128, T-E129]
claimed_by: null
verification_surface: sandbox comparison routes and gameplay-camera captures across lowPolyFacets, gameDemo, production, and default
linked_debt: []
linked_adr: [ADR-005, ADR-006, ADR-007]
created: 2026-05-20
updated: 2026-05-20
---

# T-E125: Pack-Tier Terrain Readability Audit Matrix

Define the pack-by-pack audit surface that the readability track will use as
its shared source of truth.

## Scope

- Build a matrix covering `lowPolyFacets` as the required pack and
  `gameDemo`, `production`, and `default` as reference packs
- Define explicit pass/fail checks for terrain, relief, water, fog, ownership,
  and interaction readability at gameplay camera height
- Identify the sandbox routes, fixture scenes, and capture angles that each
  follow-up readability task must prove against
- Keep experimental packs visible as review-only comparisons without holding
  them to the same acceptance bar as the required pack

## Relevant Files

- `packages/assets/src/visualPacks.ts`
- `apps/engine/src/environments/shared/renderProfiles.ts`
- `apps/engine/src/environments/sandbox/scenarios/index.ts`

## Acceptance Criteria

- The actively supported packs have a documented readability matrix with named
  review routes and gameplay-camera defaults
- Failure conditions are explicit enough that `T-E126`, `T-E127`, `T-E128`,
  and `T-E129` can close against them without redefining the bar
- Experimental packs are clearly labeled as comparison-only surfaces

