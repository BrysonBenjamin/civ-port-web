---
id: T-E132
domain: engine
title: Build the shared fixture matrix for terrain, relief, feature, resource, and improvement review
status: todo
task_type: foundation
priority: high
parent_epic: T-E123
delivery_wave: wave-1
depends_on: [T-X012]
blocks: [T-E133, T-E134, T-E141]
claimed_by: null
verification_surface: sandbox single-tile and small-grid fixture scenarios aligned to the shared taxonomy
linked_debt: []
linked_adr: [ADR-003, ADR-005, ADR-006, ADR-007]
created: 2026-05-20
updated: 2026-05-20
---

# T-E132: Shared Fixture Matrix Foundation

Build the core matrix of fixture scenes that the engine team will use for
isolated material and content review.

## Scope

- Cover terrain, relief, feature, resource, and improvement combinations using
  the active `T-X012` vocabulary
- Make it easy to review single-tile legality and small clustered content
  combinations without live portal play
- Provide stable scenario names and labels for capture tooling and future QA
- Keep the matrix reusable by readability, coverage, and performance tasks

## Relevant Files

- `apps/engine/src/environments/sandbox/scenarios/index.ts`
- `apps/engine/src/environments/sandbox/scenarios/terrain/`
- `tasks/active/T-X012-shared-mapgen-relief-feature-resource-taxonomy.md`

## Acceptance Criteria

- The sandbox exposes a stable fixture matrix aligned to the shared taxonomy
- Reviewers can isolate terrain, relief, feature, resource, and improvement
  states without custom scene setup
- Later QA and capture tasks can reference the matrix by route instead of by
  one-off scene descriptions

