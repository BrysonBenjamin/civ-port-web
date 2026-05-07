---
id: T-L112
domain: logic
title: Tune seeded world generation and expand regression coverage
status: done
priority: high
completed_date: 2026-05-06
adr_impact: [ADR-001, ADR-005, ADR-007]
depends_on: [T-L110, T-L111]
blocks: [T-E107]
claimed_by: worktree-254f
linked_debt: []
linked_adr: [ADR-001, ADR-005, ADR-007]
created: 2026-05-06
updated: 2026-05-06
---

# T-L112: Worldgen Balancing and Regression Coverage

Balanced the seeded generator around map-shape identity, climate spread, and
river behavior, then locked the new expectations down with deterministic
multi-seed tests.

## Result

- Tuned `continents` landmass shaping into a multi-anchor plate field so seeded
  continental maps now fragment into distinct clusters instead of collapsing
  into a single center blob
- Expanded river source selection beyond explicit hill/mountain tags so
  smaller continents still generate downhill rivers from high-pressure and
  high-signal uplands
- Added public `generateWorldSnapshot()` summary/debug output to support
  balancing and inspection without scraping raw tile internals
- Added regression assertions for seeded determinism, pangaea center-vs-edge
  shaping, continental cluster counts, climate spread across sampled worlds,
  and non-degenerate river density

## Verification

- `pnpm --filter @civ/logic typecheck`
- `pnpm --filter @civ/logic test`
