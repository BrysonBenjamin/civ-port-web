---
id: T-E118
domain: engine
title: Rework playground inspectors around relief, feature, and resource groupings
status: in-progress
task_type: foundation
priority: normal
parent_epic: T-E123
delivery_wave: wave-1
depends_on: [T-X012, T-L149]
blocks: []
claimed_by: civ-port-web@HEAD
verification_surface: sandbox biome inspector, seed playground, and stage replay inspector panels
linked_debt: []
linked_adr: [ADR-003, ADR-005, ADR-006, ADR-007]
created: 2026-05-16
updated: 2026-05-20
---

# T-E118: Playground Relief / Feature / Resource Inspectors

The current sandbox surfaces mix two different models:

- `BiomeInspectorScenario` already exposes an explicit `relief` control and
  review presets like “Plains Woods Hill”
- `WorldgenSeedPlaygroundScenario` and `WorldgenStageReplayScenario` still show
  a single `baseTerrain · feature` line plus an inline `resource` suffix

This task makes the engine-side inspection surfaces match the intended shared
taxonomy.

## Scope

- Update `BiomeInspectorScenario` so manual controls and preset labels map
  cleanly onto shared terrain, relief, feature, and resource concepts
- Update the seed playground and stage replay tile inspectors to render
  separate grouped rows for terrain, relief, feature, and resource state
- Revise sandbox copy/labels so “relief review” and “feature review” are not
  conflated
- Keep world-space inspection, owned-edge inspection, and debug overlay
  behavior intact while the taxonomy changes underneath

## Relevant Files

- `apps/engine/src/environments/sandbox/scenarios/terrain/BiomeInspectorScenario.tsx`
- `apps/engine/src/environments/sandbox/scenarios/terrain/WorldgenSeedPlaygroundScenario.tsx`
- `apps/engine/src/environments/sandbox/scenarios/terrain/WorldgenStageReplayScenario.tsx`
- `apps/engine/src/environments/sandbox/scenarios/index.ts`

## Acceptance Criteria

- Single-tile explorer presets such as “Plains Woods Hill” inspect as hill
  relief plus woods feature, not as overloaded feature state
- Seed playground and stage replay inspectors display terrain, relief, feature,
  and resource data in distinct groups
- No sandbox scenario loses its current quick-review coverage for hill,
  rainforest, mountain, or resource inspection

## Progress

- `BiomeInspectorScenario` review presets now treat hills and mountains as
  relief selections rather than fake feature picks
- Seed playground and stage replay inspectors now show separate terrain,
  relief, feature, and resource fields
- Playground summary panels now surface tropical rainforest counts plus
  hill-woods / hill-rainforest counts, and selected tiles expose climate gate
  state (`tropical`, `rain`, `woods`)

## Remaining Work

- Add the same grouped reporting to any remaining sandbox scenarios that still
  summarize climate or terrain outcomes with older one-line labels
- Consider a dedicated overlay or legend treatment for tropical biome bias if
  climate debugging starts to rely on it heavily
