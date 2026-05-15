---
id: T-L146
domain: logic
title: Shared landmass profile extraction
status: done
priority: high
depends_on: [T-L145]
blocks: []
claimed_by: codex/analyze-cloudflare-deployment
linked_debt: []
linked_adr: [ADR-001]
created: 2026-05-14
updated: 2026-05-14
completed_date: 2026-05-14
---

# T-L146: Shared landmass profile extraction

Refactor the map-type sampler so the core landmass algorithm is assembled from
shared internal components instead of map-type-specific branching.

## Scope

- Extract reusable macro field sampling.
- Extract plate-field generation and clustered uplift shaping.
- Extract island scatter sampling.
- Create an internal profile registry for:
  - `pangaea`
  - `continents`
  - `small-continents`
  - `archipelago`

## Acceptance

- `sampleLandmassField()` delegates through profile data and shared helpers.
- Plate-driven and scatter-driven behavior stay deterministic and reusable.
