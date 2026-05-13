---
id: T-E113
domain: engine
title: Formalize overlay layer IDs for worldgen diagnostics
status: done
priority: normal
depends_on: [T-E111, T-E112]
blocks: []
claimed_by: codex/t-e111-t-e114-worldgen-preview
completed_date: 2026-05-12
linked_debt: [D-010]
linked_adr: [ADR-003, ADR-006]
created: 2026-05-12
updated: 2026-05-12
---

# T-E113: Formalize Overlay Layer IDs For Worldgen Diagnostics

## Result

Centralized the overlay layer ids and metadata in `packages/types/src/index.ts`
and shared the overlay color buffer construction through
`packages/logic/src/worldgen/overlay.ts`, then pointed the portal and engine
worldgen views at the same registry.

## Scope

- Replace ad hoc layer-name handling with a shared registry or contract for
  worldgen overlay channels
- Keep portal and engine aligned on canonical layer ids and metadata
- Leave room for stage-aware diagnostics and future preview-only overlays
- Avoid duplicating color or routing logic across multiple UI surfaces

## Acceptance Criteria

- Overlay layer ids are canonical and shared across consumers
- Adding a new worldgen diagnostic layer no longer requires ad hoc naming in
  multiple places
- Layer metadata is stable enough for portal and engine tooling to reuse

## Verification

- `pnpm --filter @civ/logic typecheck`
- `pnpm --filter @civ/portal typecheck`
- `pnpm --filter @civ/engine typecheck`
