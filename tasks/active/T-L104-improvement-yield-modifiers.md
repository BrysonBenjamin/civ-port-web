---
id: T-L104
domain: logic
title: Move improvement yield bonuses into a shared derived-yield pipeline
status: blocked
task_type: stabilization
priority: high
parent_epic: T-L154
delivery_wave: wave-4
depends_on: [T-X012, T-L159]
blocks: []
claimed_by: null
verification_surface: logic economy and modifier tests covering improvement yields, adjacency bonuses, and unlock-gated bonuses
linked_debt: []
linked_adr: [ADR-001, ADR-002]
created: 2026-04-30
updated: 2026-05-20
---

# T-L104: Improvement Yield Modifier Mapping

Connect improvement yields and adjacency bonuses to a maintainable derived-yield
path instead of hardcoding all effects directly into tile mutation.

## Blocked By

The improvement taxonomy now depends on the active `T-X012` rollout, and the
broader canonical modifier-path migration now lives under `T-L159`. This task
should build on those newer seams instead of the completed `T-L101` / `T-L103`
history.

## Scope

- Reconcile the current baked-into-`tile.yields` approach with the modifier /
  derived-stat pipeline
- Add baseline yield mappings for supported improvements
- Add adjacency-style bonuses such as farm clustering without assuming the full
  civic tree already exists
- Consume a real unlock source for bonuses instead of hardcoding nonexistent
  Feudalism state

## Relevant Files

- `packages/logic/src/actions/handlers/buildImprovement.ts`
- `packages/logic/src/actions/handlers/improveTile.ts`
- `packages/logic/src/modifiers/`
- `packages/logic/src/systems/economy/`
- `packages/logic/tests/modifierApplication.test.ts`

## Acceptance Criteria

- Improvement yields are centrally defined and reusable
- Adjacency bonuses use shared hex-neighbor utilities
- Unlock-gated bonuses rely on actual progression/global-modifier state
- Tests cover at least one farm-adjacency bonus and one improvement yield bonus
