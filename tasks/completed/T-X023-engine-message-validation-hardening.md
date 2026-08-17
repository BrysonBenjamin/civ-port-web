---
id: T-X023
domain: cross
title: Harden engine-side message validation and fallback behavior
status: done
task_type: stabilization
priority: normal
parent_epic: T-X019
delivery_wave: wave-3
depends_on: [T-X021]
blocks: []
claimed_by: codex/t-x023-message-validation
completed_date: 2026-08-10
adr_impact: [ADR-003, ADR-005, ADR-006, ADR-007, ADR-014]
verification_surface: engine message ingestion under malformed, partial, and out-of-order protocol payloads
linked_debt: []
linked_adr: [ADR-003, ADR-005, ADR-006, ADR-007, ADR-014]
created: 2026-05-20
updated: 2026-08-10
---

# T-X023: Engine Message Validation Hardening

Make the engine-side protocol boundary more resilient so malformed or partial
messages do not corrupt scene state or crash render flows.

## Result

- Added one exhaustive protocol-owned parser for all nine portal-to-engine
  messages, including deep scene, worldgen, overlay, input, focus, and movement
  validation.
- Routed production ingestion through one shared listener that verifies the
  expected window and exact origin before parsing or dispatching a payload.
- Required embedded production to prove the portal origin through matching URL
  configuration and browser referrer signals; ambiguous origins fail closed.
- Replaced implicit partial-update behavior with explicit apply results and
  scene-preserving fallbacks for pre-bootstrap, malformed, and out-of-order
  messages.
- Normalized omitted tile visibility and elevation at bootstrap so CPU and GPU
  scene projections consume the same canonical values.
- Hardened portal iframe ingress/egress and sandbox self-message listeners with
  exact source/origin checks and bounded rejection diagnostics.
- Documented the validation, trust, and fallback rules alongside the canonical
  lane contract.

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

- [x] Engine-side ingestion rejects or safely ignores malformed messages
- [x] Fallback behavior is explicit for partial and out-of-order payloads
- [x] Validation rules stay coupled to the protocol source rather than ad hoc app
  checks

## Verification

- Portal Vitest: 9 files, 81 tests passed, including cross-boundary parser,
  transport, fallback, and iframe trust cases
- Portal and engine TypeScript checks passed
- Portal and engine lint passed
- Root monorepo typecheck and lint passed
- Engine production build passed
- Portal production code compiled; the restricted environment could not resolve
  the external Google Fonts host during final asset collection
- `git diff --check` passed
- Independent TypeScript, security, and silent-failure reviews found no remaining
  actionable issue in T-X023 scope
