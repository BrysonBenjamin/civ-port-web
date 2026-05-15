---
id: T-L144
domain: logic
title: Archipelago feature audit and acceptance matrix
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

# T-L144: Archipelago feature audit and acceptance matrix

Define deterministic review fixtures and acceptance bands for the landmass
profiles, with special focus on archipelago correctness and composition safety.

## Scope

- Add fixture coverage for standalone archipelago, wrapped archipelago,
  small-continents baseline, legacy archipelago composition, and explicit
  zone-based archipelago composition.
- Capture the review rubric in code and fixtures:
  - land ratio
  - largest landmass share
  - land-cluster count
  - coastline ratio
  - spawn-candidate availability
  - river/lake viability
- Lock baseline archipelago targets around the current 48-high studio defaults.

## Acceptance

- Deterministic fixtures exist for the agreed archipelago-focused cases.
- Archipelago baseline and wrapped variants stay within the audit bands.
- The fixture output is suitable for parity checks after compositor refactors.
