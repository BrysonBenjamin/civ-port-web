---
id: T-E134
domain: engine
title: Add screenshot and comparison-capture harnesses for pack and regression review
status: todo
task_type: foundation
priority: normal
parent_epic: T-E123
delivery_wave: wave-1
depends_on: [T-E132, T-X017]
blocks: [T-E141]
claimed_by: null
verification_surface: sandbox capture flows and engine comparison harnesses for pack-to-pack review
linked_debt: []
linked_adr: [ADR-003, ADR-005, ADR-006]
created: 2026-05-20
updated: 2026-05-20
---

# T-E134: Pack Comparison Capture Harness

Create a repeatable capture path so pack and regression reviews do not depend
on ad hoc screenshots.

## Scope

- Standardize capture routes for the fixture matrix and gameplay-complete scene
  library
- Support side-by-side review of the required and reference packs
- Keep the harness compatible with the existing relief and play review flows
- Make the resulting captures usable by future QA hooks and task verification

## Relevant Files

- `apps/engine/src/environments/sandbox/scenarios/index.ts`
- `apps/engine/package.json`
- `tasks/active/T-X017-low-poly-facets-demo-track.md`

## Acceptance Criteria

- Reviewers can capture the supported packs on the same fixture routes
- The capture flow is stable enough for repeated regression review
- Later QA tasks can depend on named capture surfaces instead of ad hoc manual
  screenshots

