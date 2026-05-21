---
id: T-E135
domain: engine
title: Add performance-oriented visual review fixtures linked to /play budgets
status: todo
task_type: foundation
priority: normal
parent_epic: T-E123
delivery_wave: wave-1
depends_on: [T-E133, T-X014]
blocks: []
claimed_by: null
verification_surface: sandbox stress scenes plus the /play performance benchmark and live perf probe
linked_debt: [D-010]
linked_adr: [ADR-003, ADR-005, ADR-006]
created: 2026-05-20
updated: 2026-05-20
---

# T-E135: Performance Review Fixtures

Add review scenes that make visual quality work easier to judge against the
current `/play` performance budget instead of as a separate afterthought.

## Scope

- Build engine-side stress scenes that correspond to meaningful `/play`
  performance risks
- Reuse the gameplay-complete library where possible instead of inventing
  one-off stress maps
- Link the fixture set to the current `T-X014` benchmark and live perf probe
- Keep the scenes useful for both visual comparison and steady-frame review

## Relevant Files

- `apps/engine/src/environments/sandbox/scenarios/index.ts`
- `apps/portal/src/lib/playWorldPerf.test.ts`
- `tasks/active/T-X014-play-efficiency-improvements.md`

## Acceptance Criteria

- The engine team has stable stress scenes that relate directly to `/play`
  performance review
- Visual changes can be screened for major steady-frame regressions before full
  integration testing
- The fixtures remain compatible with the pack comparison and QA harness work

