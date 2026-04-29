---
id: T-E017
domain: engine
title: Hold the production engine in a loading or black state until INIT_MAP arrives
status: done
priority: high
completed_date: 2026-04-28
adr_impact: [ADR-003]
linked_debt: []
linked_adr: [ADR-003]
created: 2026-04-28
updated: 2026-04-28
---

# T-E017: Production INIT_MAP Loading Gate

Hardened `ProductionRoot.tsx` so the production environment stays on a loading
screen until a validated `INIT_MAP` payload arrives and successfully passes the
normal `generateMapBuffer()` scene-setup path.

Malformed `INIT_MAP` payloads and pre-boot `UNIT_MOVE` / `INPUT_CLICK` messages
are ignored with small production-prefixed console warnings instead of
transitioning the live scene.
