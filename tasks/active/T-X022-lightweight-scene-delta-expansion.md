---
id: T-X022
domain: cross
title: Expand the lightweight scene delta path beyond overlay-only updates
status: todo
task_type: stabilization
priority: high
parent_epic: T-X019
delivery_wave: wave-3
depends_on: [T-X020, T-X021]
blocks: []
claimed_by: null
verification_surface: /play scene updates for units, selection, focus, and visibility without full scene replacement
linked_debt: [D-010]
linked_adr: [ADR-003, ADR-005, ADR-006, ADR-007]
created: 2026-05-20
updated: 2026-05-20
---

# T-X022: Lightweight Scene Delta Expansion

Extend the current lightweight update path so more visual changes can avoid a
full world replacement.

## Scope

- Add bounded delta-message categories for unit, selection, focus, and
  visibility updates where that materially reduces scene churn
- Keep the bootstrap path authoritative for full scene replacement
- Preserve clear validation and fallback behavior on both portal and engine
- Use the portal-side adapter and lane classification as the contract boundary

## Relevant Files

- `packages/protocol/src/index.ts`
- `apps/portal/src/components/EngineProvider.tsx`
- `apps/engine/src/production/`

## Acceptance Criteria

- Supported small-scene updates can travel through a lightweight path
- Full scene replacement remains the explicit fallback for larger mutations
- The delta path is described in the same lane vocabulary defined by `T-X021`

