---
id: T-X023
domain: cross
title: Harden engine-side message validation and fallback behavior
status: todo
task_type: stabilization
priority: normal
parent_epic: T-X019
delivery_wave: wave-3
depends_on: [T-X021]
blocks: []
claimed_by: null
verification_surface: engine message ingestion under malformed, partial, and out-of-order protocol payloads
linked_debt: []
linked_adr: [ADR-003, ADR-005, ADR-006]
created: 2026-05-20
updated: 2026-05-20
---

# T-X023: Engine Message Validation Hardening

Make the engine-side protocol boundary more resilient so malformed or partial
messages do not corrupt scene state or crash render flows.

## Scope

- Centralize incoming message parsing and validation
- Define fallback behavior for malformed or out-of-order messages
- Keep validation aligned to the lane model established by `T-X021`
- Preserve the engine's display-only role while improving runtime safety

## Relevant Files

- `packages/protocol/src/index.ts`
- `apps/engine/src/main.tsx`
- `apps/engine/src/production/`

## Acceptance Criteria

- Engine-side ingestion rejects or safely ignores malformed messages
- Fallback behavior is explicit for partial and out-of-order payloads
- Validation rules stay coupled to the protocol source rather than ad hoc app
  checks

