---
id: T-E008
domain: engine
title: Refactor main.tsx to route engine environments from the env query param
status: done
priority: high
completed_date: 2026-04-28
adr_impact: [ADR-003]
linked_debt: []
linked_adr: [ADR-003]
created: 2026-04-28
updated: 2026-04-28
---

# T-E008: Engine Environment Router

Added `resolveEngineEnvironment()` and updated `apps/engine/src/main.tsx` to
select `ProductionRoot`, `SandboxRoot`, or `StudioRoot` before the React tree
mounts.

Missing and unknown `?env=` values now fall back to `sandbox`, which preserves
the current direct engine launch path while separating production IPC boot from
local development environments.
