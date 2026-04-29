---
id: T-E011
domain: engine
title: Integrate Leva into Studio for real-time splat threshold tuning
status: done
priority: normal
completed_date: 2026-04-28
adr_impact: [ADR-006]
linked_debt: []
linked_adr: [ADR-006]
created: 2026-04-28
updated: 2026-04-28
---

# T-E011: Studio Leva Controls

Installed `leva`, mounted it only in `StudioRoot.tsx`, and exposed the
`createSplatMaterial` `edge0` / `edge1` thresholds as live controls.

The environment router now lazy-loads Studio, so the production path does not
eagerly load Leva. Splat threshold changes are applied through the shared
viewport as live material uniform updates rather than a separate Studio-only
renderer fork.
