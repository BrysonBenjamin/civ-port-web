---
id: T-L118
domain: logic
title: Bias river sources using rainfall and upland drainage heuristics
status: in-progress
priority: high
depends_on: [T-X008, T-L115, T-L117]
blocks: [T-L119]
claimed_by: codex/t-x008-wrap-worldgen
linked_debt: []
linked_adr: [ADR-001, ADR-005, ADR-007, ADR-008]
created: 2026-05-10
updated: 2026-05-10
---

# T-L118: Rainfall-Driven River Sources

Upgrade river source selection so it is not just "high and inland," but
explicitly prefers humid uplands and drainage-favorable terrain. This gives the
current generator a closer approximation of a rainfall map before the directed
edge contract lands.

## Scope

- Add a local rainfall/drainage source score built from moisture, elevation,
  mountain signal, and nearby upland context
- Gate low-rainfall highland vertices out of the source pool where appropriate
- Preserve deterministic `riverDensity`, inland-distance, and source-spacing
  behavior
- Add regression coverage for source quality remaining deterministic and
  producing non-trivial river networks

## Acceptance Criteria

- River starts are still deterministic for identical seed/settings
- Upland source candidates are noticeably biased toward wetter orographic zones
- Dry isolated uplands are less likely to spawn rivers than before
- Existing river density controls still change river counts without changing
  terrain generation
