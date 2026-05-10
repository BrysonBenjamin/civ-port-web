---
id: T-L119
domain: logic
title: Add no-loop routing, bend penalties, and stronger confluence shaping
status: in-progress
priority: high
depends_on: [T-L118]
blocks: [T-L120]
claimed_by: codex/t-x008-wrap-worldgen
linked_debt: []
linked_adr: [ADR-001, ADR-005, ADR-007, ADR-008]
created: 2026-05-10
updated: 2026-05-10
---

# T-L119: River Flow Constraints and Bend Control

Tighten the pathfinder so rivers follow harder hydrology rules: no self-loops,
strong U-turn penalties, gentler curvature bias, and cleaner merges into
existing rivers. This is the main behavioral pass for making rivers feel less
synthetic and less jagged.

## Scope

- Prevent revisiting local path vertices except for legal termination cases
- Score candidate edges with explicit bend and U-turn penalties
- Preserve downhill and coast-seeking behavior while discouraging switchbacks
- Add regression coverage for acyclic river graphs and legal termination

## Acceptance Criteria

- Generated river components are acyclic
- Rivers strongly avoid sharp switchbacks when alternative downhill or
  coast-improving edges exist
- Confluences remain legal and deterministic
- Existing minimum path-quality gates still suppress isolated micro-rivers
