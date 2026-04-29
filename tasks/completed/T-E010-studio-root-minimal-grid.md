---
id: T-E010
domain: engine
title: Build a Studio environment root with a single hex or 3x3 grid fixture
status: done
priority: high
completed_date: 2026-04-28
adr_impact: [ADR-005, ADR-006, ADR-007]
linked_debt: []
linked_adr: [ADR-005, ADR-006, ADR-007]
created: 2026-04-28
updated: 2026-04-28
---

# T-E010: Studio Root and Minimal Fixture

Added `StudioRoot.tsx` with a deterministic 3x3 `TileGrid` fixture that boots
via `?env=studio`.

The Studio fixture uses the normal tile-buffer path with mixed terrain and
visibility values plus tighter camera framing, giving shader and material work a
small deterministic surface without piggybacking on the full sandbox map.
