---
id: T-E013
domain: engine
title: Extract standalone mode into a Sandbox root with an IPC emulator sidebar
status: done
priority: high
completed_date: 2026-04-28
adr_impact: [ADR-003, ADR-005, ADR-007]
linked_debt: []
linked_adr: [ADR-003, ADR-005, ADR-007]
created: 2026-04-28
updated: 2026-04-28
---

# T-E013: Sandbox Root and IPC Emulator

Completed the standalone-mode extraction by making `SandboxRoot.tsx` the
default direct-launch environment and adding an emulator sidebar that dispatches
normalized `INIT_MAP`, `INPUT_CLICK`, and `UNIT_MOVE` events through the shared
portal-engine message contract.

Sandbox now also captures outbound engine events in a readable event log, so
hex click and hover behavior can be inspected without the portal iframe.
