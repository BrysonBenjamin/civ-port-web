---
id: T-L116
domain: logic
title: Add deterministic inland lake basin seeding
status: in-progress
priority: high
depends_on: [T-L112, T-X008]
blocks: []
claimed_by: codex/t-x008-wrap-worldgen
linked_debt: []
linked_adr: [ADR-001, ADR-005, ADR-007, ADR-008]
created: 2026-05-09
updated: 2026-05-09
---

# T-L116: Inland Lake Basin Pass

Move lakes beyond river-only basin-trap fallbacks by adding a deterministic
basin detection and seeding pass that can create inland water before river
tracing runs.

## Scope

- Identify inland lowland basin candidates from sampled terrain before the
  river pass
- Seed a restrained number of deterministic lakes with spacing and map-type
  tuning so they read as deliberate geography rather than random puddles
- Ensure lakes participate in moisture, water-distance heuristics, and river
  termination
- Keep fallback basin-to-lake conversion for trapped rivers where appropriate

## Acceptance Criteria

- Some seeds produce inland lakes without requiring river failure to create
  them
- Seeded lakes are treated as water by moisture, routing, and validation
- Lake placement is deterministic and does not overwhelm land generation
- Regression tests cover deterministic lake creation and lake-as-water behavior
