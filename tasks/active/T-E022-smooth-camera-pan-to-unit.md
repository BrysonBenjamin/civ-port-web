---
id: T-E022
domain: engine
title: Smooth camera pan to selected unit
status: todo
priority: low
depends_on: []
blocks: []
claimed_by: null
linked_debt: []
linked_adr: [ADR-003]
created: 2026-04-30
updated: 2026-04-30
---

# T-E022: Smooth Camera Pan to Selected Unit

When portal sends a `FOCUS_UNIT` IPC message (new message type needed in `@civ/protocol`), smoothly animate the camera to center on that unit's world position.

## What to Do

1. Add `FOCUS_UNIT` message type to `@civ/protocol` IpcMessage union
2. In the engine, listen for `FOCUS_UNIT` and read the target unit's world position
3. Animate camera target to that position over ~300ms using a lerp/easing function
4. No jitter — use `useFrame` delta-time easing, not `setTimeout`

## Acceptance Criteria

- Camera smoothly animates to center on the target unit
- Eased animation over ~300ms
- No jitter during or after animation
- `FOCUS_UNIT` message type added to `@civ/protocol`
