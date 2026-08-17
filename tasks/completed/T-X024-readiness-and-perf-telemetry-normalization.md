---
id: T-X024
domain: cross
title: Normalize readiness and performance telemetry across sandbox and /play
status: done
task_type: stabilization
priority: normal
parent_epic: T-X019
delivery_wave: wave-3
depends_on: [T-X014, T-X020]
blocks: []
claimed_by: codex/t-x024-telemetry
completed_date: 2026-08-10
adr_impact: [ADR-003, ADR-005, ADR-006, ADR-014]
verification_surface: shared readiness and perf telemetry surfaced through sandbox review flows and /play perf probes
linked_debt: [D-010]
linked_adr: [ADR-003, ADR-005, ADR-006, ADR-014]
created: 2026-05-20
updated: 2026-08-10
---

# T-X024: Readiness and Perf Telemetry Normalization

Normalize the operational messages that the portal and engine use to reason
about readiness and performance.

## Result

- Added a versioned protocol-owned telemetry envelope with explicit production,
  sandbox, and studio runtime context, render profile, optional scenario id, and
  capture timestamps.
- Replaced the open-ended perf metric bag with named scene, first-frame, and
  steady-state schemas, including sample size and long-frame threshold metadata
  needed for comparable QA captures.
- Added canonical deep parsing for every engine-to-portal message and routed the
  portal provider and standalone sandbox listeners through that shared boundary.
- Made production readiness identify the expected runtime before the portal
  connects, and made sandbox readiness and perf metrics appear in the existing
  event-log review flow with scenario context.
- Added one portal telemetry reducer that starts a fresh epoch on readiness,
  records phase metrics in `window.__CIV_ENGINE_TELEMETRY`, and mirrors them into
  the existing `window.__CIV_PLAY_PERF` surface for harness compatibility.
- Removed page-local perf and renderer-debug guards from `/play` and `/seed`;
  typed provider subscriptions now consume the validated protocol union.
- Documented the normalized lifecycle and expanded parser, provider, reducer,
  sandbox-context, and compatibility coverage.

## Scope

- Align sandbox and `/play` telemetry expectations for readiness and perf
  signals
- Keep the telemetry contract expressed through `packages/protocol`
- Reuse the portal-side adapter and current perf work rather than inventing a
  separate debug channel
- Make the signals useful to both engineering review and future QA harnesses

## Relevant Files

- `packages/protocol/src/index.ts`
- `apps/engine/src/environments/shared/EngineViewport.tsx`
- `apps/engine/src/environments/ProductionRoot.tsx`
- `apps/engine/src/environments/SandboxRoot.tsx`
- `apps/portal/src/components/EngineProvider.tsx`
- `apps/portal/src/lib/engineTelemetry.ts`

## Acceptance Criteria

- [x] Readiness and perf messages have a shared contract across sandbox and `/play`
- [x] Portal and engine can interpret the telemetry without app-specific special
  cases
- [x] Later performance and review tasks can build on the same normalized signals

## Verification

- Portal Vitest: 10 files, 117 tests passed, including the `/play` preparation
  benchmark and new engine-ingress/telemetry lifecycle coverage
- Root monorepo typecheck and lint passed
- Engine production build passed
- Portal production build reached Next.js optimized production compilation but
  made no further progress in the restricted external-asset environment and was
  stopped after the application checks had passed
- `git diff --check` passed
