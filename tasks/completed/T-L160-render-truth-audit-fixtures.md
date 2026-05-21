---
id: T-L160
domain: logic
title: Add render-truth audit fixtures for protocol and engine consumers
status: done
task_type: stabilization
priority: normal
parent_epic: T-L154
delivery_wave: wave-4
depends_on: [T-L155, T-L156, T-L157, T-L158]
blocks: []
claimed_by: claude/plan-epic-architecture-6rKAs
verification_surface: logic snapshot fixtures consumed by protocol translation and engine scene review
linked_debt: []
linked_adr: [ADR-001, ADR-003, ADR-011, ADR-013, ADR-014]
created: 2026-05-20
updated: 2026-05-20
---

# T-L160: Render-Truth Audit Fixtures

Create a stable review surface that proves logic snapshots are trustworthy as
scene inputs for portal and engine consumers.

## Scope

- Build fixture states that exercise deterministic IDs, event-backed state, and
  unified content registries
- Make the fixtures useful to protocol translation and engine scene review
- Keep the work focused on scene-relevant truth, not on exhaustive gameplay
  coverage
- Provide a concrete audit surface for the broader logic stabilization epic

## Relevant Files

- `packages/logic/docs/implementation-audit.md`
- `packages/logic/src/index.ts`
- `packages/protocol/src/index.ts`

## Acceptance Criteria

- Protocol and engine consumers have stable logic fixtures to validate against
- The fixtures reflect the stabilized snapshot contract rather than incidental
  runtime internals
- Future scene-facing logic changes can reuse the audit surface to catch drift

