---
id: T-P033
domain: portal
title: Reorganize Mapgen Studio and play inspectors around relief, features, and resources
status: done
priority: normal
depends_on: [T-X012, T-L149]
blocks: []
claimed_by: civ-port-web@HEAD
linked_debt: []
linked_adr: [ADR-003]
created: 2026-05-16
updated: 2026-05-16
completed_date: 2026-05-16
---

# T-P033: Studio Relief / Feature / Resource Grouping

The portal currently exposes climate and resource summaries, but it does not
have a first-class surface for relief separate from vegetation/features. The
play tile inspector also renders `baseTerrain · feature` on one line and keeps
`resource` as a trailing field, which mirrors the old overloaded taxonomy.

## Scope

- Update `/play` tile inspection UI so terrain, relief, feature, and resource
  appear as distinct fields
- Rework Mapgen Studio grouping and summary language to reflect relief as its
  own concept rather than hiding it under “features” or “mountains”
- Add separate comparison/reporting areas for relief distribution, feature mix,
  and resource mix where the snapshot surface supports it
- Keep the portal as a presentation layer only; classification rules remain in
  `@civ/logic`

## Relevant Files

- `apps/portal/src/components/play/PlayTileInspector.tsx`
- `apps/portal/src/components/MapgenSidebar.tsx`
- `apps/portal/src/lib/worldgenComparison.ts`
- `apps/portal/src/lib/worldgenStudio.ts`

## Acceptance Criteria

- The play inspector no longer overloads “feature” to imply relief
- Mapgen Studio can present relief, features, and resources as separate
  inspection buckets
- Comparison output remains compact but clearly separates relief mix from
  feature mix and resource mix

## Progress

- `/play` now renders terrain, relief, feature, and resource as separate tile
  inspector fields instead of collapsing relief into feature text
- `/play` world HUD now exposes tropical land counts, tropical rainforest
  counts, and hill-woods / hill-rainforest rollups so the new biome behavior
  is visible without leaving the route
- Selected `/play` tiles now expose climate gate state for the tropical
  rainforest logic (`tropical`, `rain`, `woods`)
- Mapgen Studio comparison output is being split into grouped overview,
  climate, relief, feature, and resource tables instead of one overloaded
  summary block
- Map Stats is being reshaped around dedicated climate/tropical, relief, feature,
  and resource buckets while keeping terrain share as its own view

## Completion

- Mapgen Studio now separates overview, climate, relief, feature, and resource
  reporting in both comparison output and active-world stats, matching the
  relief/feature/resource taxonomy already exposed in `/play`
