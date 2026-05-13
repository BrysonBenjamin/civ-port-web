---
id: T-E112
domain: engine
title: Introduce a preview-focused IPC contract for worldgen iteration
status: done
priority: normal
depends_on: [T-L132, T-E111]
blocks: [T-E113, T-E114]
claimed_by: codex/t-e111-t-e114-worldgen-preview
completed_date: 2026-05-12
linked_debt: [D-010]
linked_adr: [ADR-003]
created: 2026-05-12
updated: 2026-05-12
---

# T-E112: Introduce A Preview-Focused IPC Contract For Worldgen Iteration

## Result

Added a dedicated `WORLDGEN_PREVIEW` portal→engine message in
`packages/protocol/src/index.ts`, wired it through the engine render validators,
and switched the portal play page to send preview refreshes instead of
overloading every regeneration as `INIT_MAP`.

## Scope

- Add an IPC shape for iterative worldgen preview refreshes rather than
  overloading every change into a cold `INIT_MAP`
- Support stage or preview map refreshes without conflating them with first-load
  initialization
- Keep the contract compatible with the existing portal-engine split
- Avoid duplicating validation logic across the IPC boundary

## Acceptance Criteria

- Worldgen preview refreshes have a dedicated IPC contract
- Preview updates no longer need to masquerade as full bootstrap messages
- Portal and engine preview flows stay type-safe and explicit

## Verification

- `pnpm --filter @civ/logic typecheck`
- `pnpm --filter @civ/portal typecheck`
- `pnpm --filter @civ/engine typecheck`
