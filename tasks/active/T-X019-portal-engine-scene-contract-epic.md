---
id: T-X019
domain: cross
title: EPIC: Harden the portal-engine scene contract for independent delivery
status: in-progress
task_type: epic
priority: high
depends_on: [T-X014]
blocks: []
claimed_by: null
linked_debt: [D-010]
linked_adr: [ADR-003, ADR-005, ADR-006, ADR-007]
created: 2026-05-20
updated: 2026-08-10
---

# T-X019: EPIC — Portal-Engine Scene Contract Hardening

This epic covers Phase 2 of the visual strategy: turning `packages/protocol`
and the portal/engine adapters into a stable seam so both ends can keep moving
without constant integration churn.

## Scope

- Keep `packages/protocol/src/index.ts` as the canonical message contract
- Clarify the difference between full scene bootstrap messages and lightweight
  visual delta messages
- Expand the delta path beyond overlays where it materially reduces scene
  rebuilds
- Keep validation centralized on both ends
- Improve readiness, perf telemetry, and scene lifecycle handling
- Keep portal-side scene translation isolated from raw UI concerns

## Implementation Decomposition

- [x] `T-X020` — extract and harden the portal-side scene adapter layer (`wave-3`,
  stabilization)
- [x] `T-X021` — classify protocol lanes and synchronize source-vs-doc
  expectations (`wave-3`, stabilization)
- [x] `T-X022` — expand the lightweight delta path for unit, selection, focus, and
  visibility updates (`wave-3`, stabilization)
- [x] `T-X023` — harden engine-side message validation and fallback behavior
  (`wave-3`, stabilization)
- [ ] `T-X024` — normalize readiness and perf telemetry across sandbox and `/play`
  (`wave-3`, stabilization)

## Acceptance Criteria

- Engine and portal can evolve their internal structures without frequent
  protocol churn
- Overlay-only or similarly small updates do not force full scene replacement
  unless intentionally chosen
- Message validation and fallback behavior are explicit on both ends
- The contract is documented in terms of scene bootstrap, visual deltas,
  interaction relay, and runtime telemetry
