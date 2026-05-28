---
id: T-P015
domain: portal
title: Minimap component
status: done
priority: low
depends_on: []
blocks: []
claimed_by: claude/plan-epic-architecture-6rKAs
linked_debt: []
linked_adr: []
created: 2026-05-03
updated: 2026-05-21
completed_date: 2026-05-21
---

# T-P015: Minimap Component

Render a lightweight top-down minimap in the portal using `<canvas>` instead of
Three.js.

## What to Do

1. Build a fixed-size minimap canvas that colors tiles by terrain type
2. Keep the minimap in sync with map changes from `useGameStore`
3. Translate minimap clicks into engine camera movement via IPC

## Acceptance Criteria

- Renders at a stable small footprint such as 200x120px
- Reflects live terrain layout from the store
- Clicking the minimap pans or focuses the engine camera through the IPC layer

## Implementation

- `packages/protocol/src/index.ts`: Added `FocusHexEvent` to `PortalToEngineMessage` union (delta lane)
- `apps/engine/src/environments/shared/types.ts`: Extended `UnitFocusRequest` with optional `hexCoord`
- `apps/engine/src/environments/shared/portalMessages.ts`: Added `isFocusHexEvent()` type guard
- `apps/engine/src/environments/ProductionRoot.tsx`: Handle `FOCUS_HEX` → `setFocusRequest`
- `apps/engine/src/environments/shared/EngineViewport.tsx`: Camera pan resolves hex coord via `axialToWorld`
- `apps/portal/src/components/play/Minimap.tsx`: New 200×120 canvas component
- `apps/portal/src/app/play/page.tsx`: Wired minimap at `fixed bottom-4 right-4 z-50`
