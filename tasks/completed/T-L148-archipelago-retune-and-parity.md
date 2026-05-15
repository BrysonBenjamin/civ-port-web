---
id: T-L148
domain: logic
title: Archipelago retune and parity pass
status: done
priority: high
depends_on: [T-L144, T-L146, T-L147]
blocks: []
claimed_by: codex/analyze-cloudflare-deployment
linked_debt: []
linked_adr: [ADR-001]
created: 2026-05-14
updated: 2026-05-14
completed_date: 2026-05-14
---

# T-L148: Archipelago retune and parity pass

Tune archipelago so it behaves like a true island-world profile after the shared
profile extraction and compositor unification.

## Scope

- Retune the archipelago profile against the audit matrix.
- Recheck `small-continents` so it remains distinct from both `continents` and
  `archipelago`.
- Add regression coverage for:
  - archipelago as primary
  - archipelago as legacy secondary
  - archipelago in explicit zone composition

## Acceptance

- Archipelago meets the audit bands.
- Small-continents retains a distinct landmass signature after the refactor.
