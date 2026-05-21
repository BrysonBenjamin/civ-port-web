---
id: T-X024
domain: cross
title: Normalize readiness and performance telemetry across sandbox and /play
status: todo
task_type: stabilization
priority: normal
parent_epic: T-X019
delivery_wave: wave-3
depends_on: [T-X014, T-X020]
blocks: []
claimed_by: null
verification_surface: shared readiness and perf telemetry surfaced through sandbox review flows and /play perf probes
linked_debt: [D-010]
linked_adr: [ADR-003, ADR-005, ADR-006]
created: 2026-05-20
updated: 2026-05-20
---

# T-X024: Readiness and Perf Telemetry Normalization

Normalize the operational messages that the portal and engine use to reason
about readiness and performance.

## Scope

- Align sandbox and `/play` telemetry expectations for readiness and perf
  signals
- Keep the telemetry contract expressed through `packages/protocol`
- Reuse the portal-side adapter and current perf work rather than inventing a
  separate debug channel
- Make the signals useful to both engineering review and future QA harnesses

## Relevant Files

- `packages/protocol/src/index.ts`
- `apps/portal/src/lib/playWorldPerf.test.ts`
- `tasks/active/T-X014-play-efficiency-improvements.md`

## Acceptance Criteria

- Readiness and perf messages have a shared contract across sandbox and `/play`
- Portal and engine can interpret the telemetry without app-specific special
  cases
- Later performance and review tasks can build on the same normalized signals

