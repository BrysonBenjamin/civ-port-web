---
id: T-L117
domain: logic
title: Increase pangaea and continents uplift variety
status: in-progress
priority: high
depends_on: [T-L112, T-X008]
blocks: []
claimed_by: codex/t-x008-wrap-worldgen
linked_debt: []
linked_adr: [ADR-001, ADR-005, ADR-007]
created: 2026-05-09
updated: 2026-05-09
---

# T-L117: Map-Type Uplift and Mountain Variety

Improve highland variety so pangaea and continents maps expose stronger ridge
systems, more believable mountain pockets, and better terrain inputs for river
generation.

## Scope

- Tune pangaea uplift so the central landmass can produce more interior ridge
  and basin variety instead of broad uniform highland blobs
- Tune continents uplift so major landmasses form more varied ridge chains and
  upland pockets
- Adjust mountain and hill signal composition without breaking land-ratio and
  climate expectations
- Add regression checks around mountain/hill presence and cross-map variation

## Acceptance Criteria

- Pangaea and continents both show stronger mountain and hill variety across
  sampled seeds
- Changes do not collapse existing land-ratio or climate-spread expectations
- Deterministic generation is preserved for identical settings
- Regression tests cover non-degenerate upland counts across representative
  seeds
