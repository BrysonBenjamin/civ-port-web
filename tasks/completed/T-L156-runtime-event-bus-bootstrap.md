---
id: T-L156
domain: logic
title: Wire setupEventBus into real portal and /play bootstrap paths
status: done
task_type: stabilization
priority: high
parent_epic: T-L154
delivery_wave: wave-4
depends_on: []
blocks: [T-L157, T-L160]
claimed_by: claude/plan-epic-architecture-6rKAs
verification_surface: portal bootstrap, /play startup, and logic event listener smoke tests
linked_debt: []
linked_adr: [ADR-001, ADR-003]
created: 2026-05-20
updated: 2026-05-20
---

# T-L156: Runtime Event Bus Bootstrap

Make the event system real in the actual runtime paths that portal and `/play`
use instead of leaving it as a side utility.

## Scope

- Identify the live startup paths that should initialize logic event listeners
- Wire `setupEventBus()` into those paths without leaking engine ownership into
  logic
- Keep bootstrap behavior explicit so later event-driven systems have a stable
  runtime foundation
- Avoid duplicate initialization across test, sandbox, and play flows

## Relevant Files

- `packages/logic/src/events/setup.ts`
- `apps/portal/src/store/useGameStore.ts`
- `packages/logic/src/index.ts`

## Acceptance Criteria

- The live portal and `/play` paths initialize the event bus deliberately
- Event listeners do not depend on hidden bootstraps or side imports
- Later event-emission work has a real runtime path behind it

