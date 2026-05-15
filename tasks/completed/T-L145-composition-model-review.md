---
id: T-L145
domain: logic
title: Composition model review for flat zones versus nested blends
status: done
priority: high
depends_on: []
blocks: []
claimed_by: codex/analyze-cloudflare-deployment
linked_debt: []
linked_adr: [ADR-001]
created: 2026-05-14
updated: 2026-05-14
completed_date: 2026-05-14
---

# T-L145: Composition model review for flat zones versus nested blends

Record the composition decision for the current worldgen model and use it to
guide the compositor refactor.

## Decision frame

- Compare flat overlapping `WorldgenZone[]` weights with nested per-zone blends.
- Score both approaches on:
  - expressiveness
  - backward compatibility
  - validation complexity
  - performance
  - portal UX cost
  - debugging and testability

## Expected outcome

- Choose flat overlapping zones as the canonical public composition model.
- Keep `mapType`, `secondaryMapType`, and `landmassBlendMode` as compatibility
  inputs that compile into the canonical internal composition flow.
- Do not add nested public zone types in this phase.
