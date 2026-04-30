---
id: T-E019
domain: engine
title: Unit mesh instanced rendering
status: todo
priority: high
depends_on: []
blocks: [T-E020]
claimed_by: null
linked_debt: []
linked_adr: [ADR-006, ADR-007]
created: 2026-04-30
updated: 2026-04-30
---

# T-E019: Unit Mesh Instanced Rendering

Render units as `instancedMesh` objects in `UnitManager.tsx`. Each unit type maps to a distinct geometry + TSL material.

## What to Do

1. Create `apps/engine/src/components/UnitManager.tsx`
2. Group units by type; render each group as an `instancedMesh`
3. Update instance matrices from unit world positions on `INIT_MAP` and `HEX_CLICKED` IPC messages
4. Use TSL node materials only — no GLSL

## Acceptance Criteria

- 100 units render without per-draw-call overhead
- Unit positions update on `HEX_CLICKED` / `INIT_MAP` messages
- TSL materials only (imports from `three/tsl`)
- No GLSL strings anywhere in this component
