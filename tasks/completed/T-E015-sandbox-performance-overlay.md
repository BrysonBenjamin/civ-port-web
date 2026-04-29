---
id: T-E015
domain: engine
title: Add a Sandbox performance overlay for large scene workloads
status: done
priority: normal
completed_date: 2026-04-28
adr_impact: [ADR-005, ADR-006]
linked_debt: []
linked_adr: [ADR-005, ADR-006]
created: 2026-04-28
updated: 2026-04-28
---

# T-E015: Sandbox Performance Monitoring

Mounted a Sandbox-only stats overlay through the shared viewport shell and
added a UI toggle so large-scene frame-time checks stay available without
touching the production engine path.

`large-island` is now the primary terrain and clutter stress baseline, while
`unit-stress-test` is documented as the follow-up benchmark for future
unit-instancing work.
