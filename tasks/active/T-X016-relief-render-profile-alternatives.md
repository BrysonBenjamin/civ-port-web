---
id: T-X016
domain: cross
title: Compare relief renderer alternatives under stress capture
status: in-progress
priority: high
depends_on: [T-X015]
blocks: []
claimed_by: codex/relief-visual-performance
linked_debt: [D-010]
linked_adr: [ADR-005, ADR-006, ADR-007]
created: 2026-05-18
updated: 2026-05-18
---

# T-X016: Relief Renderer Alternatives

Analyze the expensive `default` relief path as the baseline to beat, then add
sandbox-only relief render alternatives for the `Relief Stress Test` fixture.

## Scope

- Keep `/play` on the existing `gameDemo` profile until a follow-up pass chooses
  a new production candidate.
- Add four practical game-rendering alternatives plus two creative low-poly
  alternatives as sandbox render profiles.
- Keep `default`, `production`, and `gameDemo` available as comparison baselines.
- Add automated browser capture for steady-frame relief stress metrics.

## Acceptance

- The sandbox render-profile selector exposes all six new profiles.
- Each new profile renders the existing `Relief Stress Test` fixture without
  changing the fixture footprint or portal IPC.
- Primitive relief sidecars avoid duplicate mountain GLB clutter where used.
- Automated capture reports steady-frame metrics for baseline and new profiles.
- Engine typecheck/build and portal prep benchmarks still pass.

## Verification

- `pnpm --filter @civ/engine typecheck` — passed
- `pnpm --filter @civ/engine build` — passed
- `pnpm --filter @civ/portal typecheck` — passed
- `pnpm --filter @civ/portal bench:play` — passed
- `pnpm --filter @civ/engine bench:relief` — implemented, but local execution
  was blocked by sandbox server binding permissions (`listen EPERM 127.0.0.1:5173`);
  escalation was unavailable in this environment

## Progress Notes

- Added central render-profile configuration for baseline, practical relief, and
  low-poly relief strategies.
- Added primitive relief sidecar rendering for mesh-stamp and token profiles.
- Added a Playwright relief-stress capture harness exposed through the engine
  package script without adding a new lockfile dependency.
