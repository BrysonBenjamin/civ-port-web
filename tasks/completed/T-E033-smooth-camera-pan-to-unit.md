---
id: T-E033
domain: engine
title: Smooth camera pan to selected unit
status: done
priority: low
depends_on: []
blocks: []
claimed_by: a975
completed_date: 2026-05-05
adr_impact: [ADR-003, ADR-007]
linked_debt: []
linked_adr: [ADR-003]
created: 2026-05-03
updated: 2026-05-05
---

# T-E033: Smooth Camera Pan to Selected Unit

When the portal sends a `FOCUS_UNIT` message, smoothly animate the engine
camera to center on that unit's world position.

## What to Do

1. Add `FOCUS_UNIT` to `@civ/protocol` if it does not already exist
2. Listen for the message in the engine and resolve the target unit position
3. Animate the camera target over roughly 300ms using frame-based easing
4. Avoid timer-based jitter or post-animation snapping

## Acceptance Criteria

- Camera smoothly centers on the target unit
- The animation uses eased motion over roughly 300ms
- The IPC contract is updated if a new message type is required

## Result

- Added `FOCUS_UNIT` to `@civ/protocol` and documented it in the IPC spec
- Implemented a frame-based eased camera animation in `EngineViewport.tsx`
  that recenters on the resolved unit world position without timer jitter
