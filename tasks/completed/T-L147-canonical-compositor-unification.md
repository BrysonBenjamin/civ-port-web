---
id: T-L147
domain: logic
title: Canonical compositor unification
status: done
priority: high
depends_on: [T-L145, T-L146]
blocks: []
claimed_by: codex/analyze-cloudflare-deployment
linked_debt: []
linked_adr: [ADR-001]
created: 2026-05-14
updated: 2026-05-14
completed_date: 2026-05-14
---

# T-L147: Canonical compositor unification

Route single-map, legacy blended, and explicit zone generation through one
resolved composition flow.

## Scope

- Compile legacy composer settings through canonical composition helpers.
- Resolve per-zone seeds, per-zone macro noise, and per-zone plate budgets once.
- Remove the split in `generateTileSamples()` between zone and legacy paths.

## Acceptance

- Single `mapType` worlds, legacy secondary-map blends, and explicit zones all
  generate through the same resolved composition executor.
- Backward-compatible legacy settings continue to round-trip through recipes.
