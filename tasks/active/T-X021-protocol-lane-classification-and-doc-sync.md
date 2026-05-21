---
id: T-X021
domain: cross
title: Classify protocol lanes and synchronize source versus docs
status: todo
task_type: stabilization
priority: normal
parent_epic: T-X019
delivery_wave: wave-3
depends_on: [T-X020]
blocks: [T-X022, T-X023]
claimed_by: null
verification_surface: packages/protocol source, ipc-protocol docs, and portal-engine message inventory review
linked_debt: []
linked_adr: [ADR-003, ADR-005, ADR-006, ADR-007]
created: 2026-05-20
updated: 2026-05-20
---

# T-X021: Protocol Lane Classification and Doc Sync

Turn the current message contract into an explicit set of lanes so bootstrap,
deltas, input relay, and telemetry are described the same way in code and docs.

## Scope

- Inventory the active protocol messages and classify them into bootstrap,
  visual delta, input relay, and telemetry lanes
- Make `packages/protocol/src/index.ts` the clear canonical source for the
  classification
- Synchronize `docs/architecture/ipc-protocol.md` to that source model
- Leave future delta expansion work with a cleaner contract boundary

## Relevant Files

- `packages/protocol/src/index.ts`
- `docs/architecture/ipc-protocol.md`
- `tasks/active/T-X019-portal-engine-scene-contract-epic.md`

## Acceptance Criteria

- The active protocol has an explicit lane classification in source and docs
- The docs follow protocol source rather than redefining it independently
- Later message-expansion and validation tasks can reference the same lane
  terminology

