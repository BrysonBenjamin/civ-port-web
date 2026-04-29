---
id: T-X004
domain: cross
title: Normalize the shared portal-engine IPC contract before Sandbox emulator work
status: done
priority: high
completed_date: 2026-04-28
adr_impact: [ADR-003]
linked_debt: []
linked_adr: [ADR-003]
created: 2026-04-28
updated: 2026-04-28
---

# T-X004: Normalize Portal-Engine IPC Contract

Expanded `@civ/protocol` to represent the engine's real message shapes and
aligned the engine/docs to the shared contract.

`INPUT_CLICK` is now handled via the shared `type` field, `HEX_CLICKED` carries
both `coord` and `intersectPoint`, hover events are documented in the protocol,
and the engine / portal docs now point at the same normalized IPC surface.
