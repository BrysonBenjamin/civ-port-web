---
id: T-X020
domain: cross
title: Extract and harden the portal-side scene adapter layer
status: todo
task_type: stabilization
priority: high
parent_epic: T-X019
delivery_wave: wave-3
depends_on: [T-X014]
blocks: [T-X022, T-X024]
claimed_by: null
verification_surface: /play scene bootstrap and worldgen preview handoff through a single portal-side translation layer
linked_debt: [D-010]
linked_adr: [ADR-003, ADR-005, ADR-006, ADR-007]
created: 2026-05-20
updated: 2026-05-20
---

# T-X020: Portal-Side Scene Adapter Extraction

Isolate the portal logic that translates gameplay state into engine scene
payloads so protocol evolution does not leak through UI code.

## Scope

- Extract a clear adapter layer from `GameState` and worldgen preview data into
  protocol scene payloads
- Keep `useGameStore` and play UI ownership separate from scene serialization
- Make the adapter reusable for bootstrap and lightweight update flows
- Preserve current protocol ownership in `packages/protocol`

## Relevant Files

- `apps/portal/src/app/play/page.tsx`
- `apps/portal/src/components/EngineProvider.tsx`
- `packages/protocol/src/index.ts`

## Acceptance Criteria

- Portal-side scene translation is isolated from route and HUD concerns
- Bootstrap and preview messages can be traced through one adapter layer
- Later delta and telemetry tasks can extend the adapter without reworking play
  UI ownership

