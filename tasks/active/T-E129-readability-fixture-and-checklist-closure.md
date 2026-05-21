---
id: T-E129
domain: engine
title: Close the readability fixture loop and checklist coverage
status: todo
task_type: foundation
priority: normal
parent_epic: T-E121
delivery_wave: wave-2
depends_on: [T-E126, T-E127, T-E128, T-X018]
blocks: []
claimed_by: null
verification_surface: sandbox readability fixtures, comparison captures, and the T-X018 single-tile coverage checklist
linked_debt: []
linked_adr: [ADR-003, ADR-005, ADR-006, ADR-007]
created: 2026-05-20
updated: 2026-05-20
---

# T-E129: Readability Fixture and Checklist Closure

Finish the readability track by making sure the review fixtures and the active
coverage checklist actually prove the intended visual bar.

## Scope

- Add or refine sandbox routes that directly exercise the failure cases found in
  `T-E126`, `T-E127`, and `T-E128`
- Map those routes back onto the actively maintained `T-X018` checklist
- Ensure the required and reference packs can be reviewed on the same fixture
  surface without ad hoc setup
- Leave a stable review harness that future readability regressions can reuse

## Relevant Files

- `tasks/active/T-X018-graphic-pack-single-tile-coverage-checklist.md`
- `apps/engine/src/environments/sandbox/scenarios/index.ts`
- `apps/engine/src/environments/sandbox/scenarios/terrain/`

## Acceptance Criteria

- The readability epic has a closed fixture loop tied to the active checklist
- The supported packs can be reviewed from stable routes with no manual scene
  prep
- Future readability work can reuse the fixtures without redefining coverage

