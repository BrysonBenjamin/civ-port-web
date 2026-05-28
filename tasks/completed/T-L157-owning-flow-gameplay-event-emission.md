---
id: T-L157
domain: logic
title: Emit missing gameplay events from the state transitions that own them
status: done
task_type: stabilization
priority: high
parent_epic: T-L154
delivery_wave: wave-4
depends_on: [T-L156]
blocks: [T-L160]
claimed_by: claude/plan-epic-architecture-6rKAs
verification_surface: logic action tests for city founding and combat outcomes plus listener integration smoke tests
linked_debt: []
linked_adr: [ADR-001, ADR-002, ADR-003]
created: 2026-05-20
updated: 2026-05-20
---

# T-L157: Owning-Flow Gameplay Event Emission

Emit the missing runtime events from the exact actions and flows that actually
own those gameplay outcomes.

## Scope

- Add `CITY_FOUNDED`, `COMBAT_WON`, and `UNIT_KILLED` emission to the owning
  state transitions
- Keep action ownership explicit instead of introducing a second-pass emitter
- Confirm the emitted events match the listeners already present in logic
- Focus on the event gaps that directly affect renderable truth and progression

## Relevant Files

- `packages/logic/src/actions/handlers/foundCity.ts`
- `packages/logic/src/actions/handlers/attack.ts`
- `packages/logic/src/events/events.ts`

## Acceptance Criteria

- City founding and combat flows emit the expected runtime events
- Existing listeners can react through real runtime pathways
- Scene-relevant progression state no longer depends on missing emitters

