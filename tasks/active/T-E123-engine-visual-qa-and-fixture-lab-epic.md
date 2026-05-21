---
id: T-E123
domain: engine
title: EPIC: Build the engine visual QA and fixture lab
status: todo
task_type: epic
priority: normal
depends_on: [T-E118]
blocks: []
claimed_by: null
linked_debt: []
linked_adr: [ADR-003, ADR-005, ADR-006, ADR-007]
created: 2026-05-20
updated: 2026-05-20
---

# T-E123: EPIC — Engine Visual QA and Fixture Lab

This epic formalizes the sandbox and studio environment as the main place to
review engine quality without depending on live portal play.

## Why This Exists

Parallel visual development works best when the engine team can validate looks,
coverage, and regressions in a controlled environment. The current sandbox has
strong pieces, but the review surface is still growing piecemeal.

## Scope

- Expand the fixture library for terrain, relief, features, resources,
  improvements, and late-game clutter
- Build scenario-oriented audit surfaces for single-tile review and
  gameplay-complete review
- Improve grouped inspectors and visual review labels
- Add or stabilize performance and regression review harnesses for key looks
- Keep worldgen stage replay useful as a visual debugging tool

## Implementation Decomposition

- `T-E132` — build the shared fixture matrix for terrain, relief, feature,
  resource, and improvement combinations (`wave-1`, foundation)
- `T-E133` — create gameplay-complete review scenario libraries for ownership,
  water, early-game, and late-game scenes (`wave-1`, foundation)
- `T-E118` — extend grouped inspectors and label completion across remaining
  sandbox surfaces as the existing fold-in task
- `T-E134` — add screenshot and comparison-capture harnesses for pack and
  regression review (`wave-1`, foundation)
- `T-E135` — add performance-oriented review fixtures linked to `T-X014`
  (`wave-1`, foundation)

## Acceptance Criteria

- The engine team can review most visual changes without booting the portal
- Sandbox scenarios cover both isolated materials and gameplay-like scenes
- Inspectors speak the same shared taxonomy as logic and protocol
- Review fixtures are good enough to catch visual regressions before `/play`
  integration
